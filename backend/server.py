from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, UploadFile, File, Depends
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import csv
import io

# Firebase Admin SDK
import firebase_admin
from firebase_admin import credentials, auth

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Initialize Firebase Admin
firebase_credentials_path = os.environ.get('FIREBASE_CREDENTIALS_PATH', ROOT_DIR / 'firebase-admin.json')
firebase_credentials_json = os.environ.get('FIREBASE_CREDENTIALS_JSON')

if firebase_credentials_json:
    # Use JSON string from environment variable (for production)
    cred_dict = json.loads(firebase_credentials_json)
    cred = credentials.Certificate(cred_dict)
elif os.path.exists(firebase_credentials_path):
    # Use file path (for local development)
    cred = credentials.Certificate(str(firebase_credentials_path))
else:
    raise Exception("Firebase credentials not found. Set FIREBASE_CREDENTIALS_JSON or FIREBASE_CREDENTIALS_PATH")

if not firebase_admin._apps:
    firebase_admin.initialize_app(cred)

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Category(BaseModel):
    model_config = ConfigDict(extra="ignore")
    category_id: str = Field(default_factory=lambda: f"cat_{uuid.uuid4().hex[:12]}")
    user_id: str
    name: str
    color: str = "#22C55E"
    icon: str = "tag"
    is_default: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CategoryCreate(BaseModel):
    name: str
    color: str = "#22C55E"
    icon: str = "tag"

class Expense(BaseModel):
    model_config = ConfigDict(extra="ignore")
    expense_id: str = Field(default_factory=lambda: f"exp_{uuid.uuid4().hex[:12]}")
    user_id: str
    date: str  # YYYY-MM-DD format
    description: str
    value_usd: float
    value_brl: float
    category_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ExpenseCreate(BaseModel):
    date: str
    description: str
    value_usd: float
    value_brl: float
    category_id: Optional[str] = None

class ExpenseUpdate(BaseModel):
    date: Optional[str] = None
    description: Optional[str] = None
    value_usd: Optional[float] = None
    value_brl: Optional[float] = None
    category_id: Optional[str] = None

class SpendingGoal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    goal_id: str = Field(default_factory=lambda: f"goal_{uuid.uuid4().hex[:12]}")
    user_id: str
    category_id: str
    monthly_limit: float
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SpendingGoalCreate(BaseModel):
    category_id: str
    monthly_limit: float

class Alert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    alert_id: str = Field(default_factory=lambda: f"alert_{uuid.uuid4().hex[:12]}")
    user_id: str
    category_id: str
    message: str
    percentage: float
    is_read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ==================== FIREBASE AUTH HELPER ====================

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    """Verify Firebase ID token and get/create user"""
    try:
        # Verify the Firebase ID token
        decoded_token = auth.verify_id_token(credentials.credentials)
        
        firebase_uid = decoded_token['uid']
        email = decoded_token.get('email', '')
        name = decoded_token.get('name', email.split('@')[0])
        picture = decoded_token.get('picture')
        
        # Check if user exists in our database
        existing_user = await db.users.find_one({"user_id": firebase_uid}, {"_id": 0})
        
        if existing_user:
            # Update user info if changed
            await db.users.update_one(
                {"user_id": firebase_uid},
                {"$set": {"name": name, "picture": picture}}
            )
            return User(**existing_user)
        else:
            # Create new user
            user_doc = {
                "user_id": firebase_uid,
                "email": email,
                "name": name,
                "picture": picture,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(user_doc)
            
            # Create default categories for new user
            default_categories = [
                {"name": "Mercado", "color": "#22C55E", "icon": "shopping-cart"},
                {"name": "Compras", "color": "#6366F1", "icon": "shopping-bag"},
                {"name": "Presente", "color": "#EC4899", "icon": "gift"},
                {"name": "Gasolina", "color": "#F59E0B", "icon": "fuel"},
                {"name": "Casa", "color": "#8B5CF6", "icon": "home"},
                {"name": "Outros", "color": "#64748B", "icon": "tag"},
            ]
            for cat in default_categories:
                cat_doc = {
                    "category_id": f"cat_{uuid.uuid4().hex[:12]}",
                    "user_id": firebase_uid,
                    "name": cat["name"],
                    "color": cat["color"],
                    "icon": cat["icon"],
                    "is_default": True,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                await db.categories.insert_one(cat_doc)
            
            return User(**user_doc)
            
    except auth.InvalidIdTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication token")
    except auth.ExpiredIdTokenError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        logger.error(f"Auth error: {str(e)}")
        raise HTTPException(status_code=401, detail="Authentication failed")

# ==================== AUTH ROUTES ====================

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current user info"""
    return {
        "user_id": user.user_id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture
    }

# ==================== CATEGORY ROUTES ====================

@api_router.get("/categories")
async def get_categories(user: User = Depends(get_current_user)):
    """Get all categories for user"""
    categories = await db.categories.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).to_list(100)
    return categories

@api_router.post("/categories")
async def create_category(data: CategoryCreate, user: User = Depends(get_current_user)):
    """Create a new category"""
    cat_doc = {
        "category_id": f"cat_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "name": data.name,
        "color": data.color,
        "icon": data.icon,
        "is_default": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.categories.insert_one(cat_doc)
    cat_doc.pop("_id", None)
    return cat_doc

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, user: User = Depends(get_current_user)):
    """Delete a category"""
    result = await db.categories.delete_one({
        "category_id": category_id,
        "user_id": user.user_id,
        "is_default": False
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found or is default")
    return {"message": "Category deleted"}

# ==================== EXPENSE ROUTES ====================

@api_router.get("/expenses")
async def get_expenses(
    month: Optional[str] = None,
    year: Optional[str] = None,
    category_id: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get expenses with optional filters"""
    query = {"user_id": user.user_id}
    
    if month and year:
        query["date"] = {"$regex": f"^{year}-{month.zfill(2)}"}
    elif year:
        query["date"] = {"$regex": f"^{year}"}
    
    if category_id:
        query["category_id"] = category_id
    
    expenses = await db.expenses.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return expenses

@api_router.post("/expenses")
async def create_expense(data: ExpenseCreate, user: User = Depends(get_current_user)):
    """Create a new expense"""
    expense_doc = {
        "expense_id": f"exp_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "date": data.date,
        "description": data.description,
        "value_usd": data.value_usd,
        "value_brl": data.value_brl,
        "category_id": data.category_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.expenses.insert_one(expense_doc)
    
    # Check spending goals and create alerts
    await check_spending_goals(user.user_id, data.category_id)
    
    return {k: v for k, v in expense_doc.items() if k != "_id"}

@api_router.put("/expenses/{expense_id}")
async def update_expense(
    expense_id: str,
    data: ExpenseUpdate,
    user: User = Depends(get_current_user)
):
    """Update an expense"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.expenses.update_one(
        {"expense_id": expense_id, "user_id": user.user_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    expense = await db.expenses.find_one(
        {"expense_id": expense_id},
        {"_id": 0}
    )
    return expense

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, user: User = Depends(get_current_user)):
    """Delete an expense"""
    result = await db.expenses.delete_one({
        "expense_id": expense_id,
        "user_id": user.user_id
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    return {"message": "Expense deleted"}

@api_router.post("/expenses/import")
async def import_csv(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    """Import expenses from CSV file"""
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    content = await file.read()
    
    # Try to decode with different encodings
    for encoding in ['utf-8', 'latin-1', 'cp1252']:
        try:
            decoded = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    
    # Detect delimiter - prioritize semicolon if present in first line
    first_line = decoded.split('\n')[0]
    delimiter = ';' if ';' in first_line else ','
    
    reader = csv.DictReader(io.StringIO(decoded), delimiter=delimiter)
    
    imported = 0
    errors = []
    skipped = 0
    
    for idx, row in enumerate(reader):
        try:
            # Map column names (support multiple variations)
            date = (row.get('data') or row.get('Data') or row.get('DATE') or 
                   row.get('date') or '')
            description = (row.get('descricao') or row.get('Descricao') or row.get('DESCRICAO') or
                          row.get('descrição') or row.get('Descrição') or row.get('description') or '')
            value_usd = (row.get('ValorDolar') or row.get('valordolar') or row.get('valor dolar') or 
                        row.get('valor_dolar') or row.get('Valor Dolar') or row.get('value_usd') or 
                        row.get('USD') or '0')
            value_brl = (row.get('ValorReal') or row.get('valorreal') or row.get('valor real') or 
                        row.get('valor_real') or row.get('Valor Real') or row.get('value_brl') or 
                        row.get('BRL') or '0')
            
            # Skip rows without date or description
            if not date or not description:
                errors.append(f"Row {idx + 2}: Missing date or description")
                continue
            
            # Skip subtotal rows or invalid dates
            desc_lower = description.lower().strip()
            if desc_lower in ['subtotal', 'total', 'saldo']:
                skipped += 1
                continue
            
            # Parse values - handle Brazilian format (1.234,56 or -1.234,56)
            def parse_brazilian_number(val):
                val = str(val).strip()
                if not val or val == '-':
                    return 0.0
                # Remove currency symbols
                val = val.replace('R$', '').replace('$', '').strip()
                # Check if negative
                is_negative = val.startswith('-')
                val = val.lstrip('-')
                # Handle Brazilian format: 1.234,56 -> 1234.56
                if ',' in val and '.' in val:
                    # Has both - assume 1.234,56 format
                    val = val.replace('.', '').replace(',', '.')
                elif ',' in val:
                    # Only comma - assume decimal separator
                    val = val.replace(',', '.')
                # Parse the number
                try:
                    num = float(val)
                    return -num if is_negative else num
                except ValueError:
                    return 0.0
            
            parsed_usd = parse_brazilian_number(value_usd)
            parsed_brl = parse_brazilian_number(value_brl)
            
            # Skip negative values (payments/credits) if both are negative or zero
            if parsed_brl < 0 or (parsed_brl == 0 and parsed_usd == 0):
                skipped += 1
                continue
            
            # Parse date (support multiple formats)
            date_str = date.strip()
            parsed_date = None
            for fmt in ['%d/%m/%Y', '%Y-%m-%d', '%d-%m-%Y', '%m/%d/%Y']:
                try:
                    parsed_date = datetime.strptime(date_str, fmt)
                    break
                except ValueError:
                    continue
            
            if not parsed_date:
                errors.append(f"Row {idx + 2}: Invalid date format '{date_str}'")
                continue
            
            # Skip very old dates (like 01/01/2001 used for subtotals)
            if parsed_date.year < 2020:
                skipped += 1
                continue
            
            date_str = parsed_date.strftime('%Y-%m-%d')
            
            expense_doc = {
                "expense_id": f"exp_{uuid.uuid4().hex[:12]}",
                "user_id": user.user_id,
                "date": date_str,
                "description": description.strip(),
                "value_usd": parsed_usd,
                "value_brl": parsed_brl,
                "category_id": None,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.expenses.insert_one(expense_doc)
            imported += 1
            
        except Exception as e:
            errors.append(f"Row {idx + 2}: {str(e)}")
    
    return {
        "imported": imported,
        "skipped": skipped,
        "errors": errors[:10],
        "total_errors": len(errors)
    }

# ==================== SPENDING GOALS ROUTES ====================

@api_router.get("/goals")
async def get_goals(user: User = Depends(get_current_user)):
    """Get all spending goals for user"""
    goals = await db.spending_goals.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).to_list(100)
    return goals

@api_router.post("/goals")
async def create_goal(data: SpendingGoalCreate, user: User = Depends(get_current_user)):
    """Create or update a spending goal"""
    # Check if goal exists for this category
    existing = await db.spending_goals.find_one({
        "user_id": user.user_id,
        "category_id": data.category_id
    })
    
    if existing:
        await db.spending_goals.update_one(
            {"goal_id": existing["goal_id"]},
            {"$set": {"monthly_limit": data.monthly_limit}}
        )
        return {"message": "Goal updated", "goal_id": existing["goal_id"]}
    
    goal_doc = {
        "goal_id": f"goal_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "category_id": data.category_id,
        "monthly_limit": data.monthly_limit,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.spending_goals.insert_one(goal_doc)
    return {k: v for k, v in goal_doc.items() if k != "_id"}

@api_router.delete("/goals/{goal_id}")
async def delete_goal(goal_id: str, user: User = Depends(get_current_user)):
    """Delete a spending goal"""
    result = await db.spending_goals.delete_one({
        "goal_id": goal_id,
        "user_id": user.user_id
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Goal not found")
    return {"message": "Goal deleted"}

# ==================== ALERTS ROUTES ====================

@api_router.get("/alerts")
async def get_alerts(user: User = Depends(get_current_user)):
    """Get unread alerts for user"""
    alerts = await db.alerts.find(
        {"user_id": user.user_id, "is_read": False},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return alerts

@api_router.put("/alerts/{alert_id}/read")
async def mark_alert_read(alert_id: str, user: User = Depends(get_current_user)):
    """Mark an alert as read"""
    await db.alerts.update_one(
        {"alert_id": alert_id, "user_id": user.user_id},
        {"$set": {"is_read": True}}
    )
    return {"message": "Alert marked as read"}

async def check_spending_goals(user_id: str, category_id: Optional[str]):
    """Check if spending exceeded goals and create alerts"""
    if not category_id:
        return
    
    goal = await db.spending_goals.find_one({
        "user_id": user_id,
        "category_id": category_id
    })
    
    if not goal:
        return
    
    # Get current month spending
    now = datetime.now(timezone.utc)
    month_prefix = now.strftime('%Y-%m')
    
    pipeline = [
        {"$match": {
            "user_id": user_id,
            "category_id": category_id,
            "date": {"$regex": f"^{month_prefix}"}
        }},
        {"$group": {
            "_id": None,
            "total": {"$sum": "$value_brl"}
        }}
    ]
    
    result = await db.expenses.aggregate(pipeline).to_list(1)
    total = result[0]["total"] if result else 0
    
    monthly_limit = goal["monthly_limit"]
    percentage = (total / monthly_limit) * 100 if monthly_limit > 0 else 0
    
    # Create alert at 80% and 100%
    if percentage >= 80:
        category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
        cat_name = category["name"] if category else "Categoria"
        
        if percentage >= 100:
            message = f"Você ultrapassou o limite de {cat_name}! Gasto: R$ {total:.2f} / Limite: R$ {monthly_limit:.2f}"
        else:
            message = f"Atenção! Você atingiu {percentage:.0f}% do limite de {cat_name}. Gasto: R$ {total:.2f} / Limite: R$ {monthly_limit:.2f}"
        
        # Check if similar alert exists today
        today = now.strftime('%Y-%m-%d')
        existing = await db.alerts.find_one({
            "user_id": user_id,
            "category_id": category_id,
            "created_at": {"$regex": f"^{today}"}
        })
        
        if not existing:
            alert_doc = {
                "alert_id": f"alert_{uuid.uuid4().hex[:12]}",
                "user_id": user_id,
                "category_id": category_id,
                "message": message,
                "percentage": percentage,
                "is_read": False,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.alerts.insert_one(alert_doc)

# ==================== DASHBOARD ROUTES ====================

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(user: User = Depends(get_current_user)):
    """Get dashboard summary data"""
    now = datetime.now(timezone.utc)
    current_month = now.strftime('%Y-%m')
    current_year = now.strftime('%Y')
    
    # Monthly total
    monthly_pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "date": {"$regex": f"^{current_month}"}
        }},
        {"$group": {
            "_id": None,
            "total_brl": {"$sum": "$value_brl"},
            "total_usd": {"$sum": "$value_usd"},
            "count": {"$sum": 1}
        }}
    ]
    monthly_result = await db.expenses.aggregate(monthly_pipeline).to_list(1)
    monthly = monthly_result[0] if monthly_result else {"total_brl": 0, "total_usd": 0, "count": 0}
    
    # Yearly total
    yearly_pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "date": {"$regex": f"^{current_year}"}
        }},
        {"$group": {
            "_id": None,
            "total_brl": {"$sum": "$value_brl"},
            "total_usd": {"$sum": "$value_usd"},
            "count": {"$sum": 1}
        }}
    ]
    yearly_result = await db.expenses.aggregate(yearly_pipeline).to_list(1)
    yearly = yearly_result[0] if yearly_result else {"total_brl": 0, "total_usd": 0, "count": 0}
    
    # Categories breakdown for current month
    categories_pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "date": {"$regex": f"^{current_month}"}
        }},
        {"$group": {
            "_id": "$category_id",
            "total_brl": {"$sum": "$value_brl"}
        }},
        {"$sort": {"total_brl": -1}}
    ]
    categories_result = await db.expenses.aggregate(categories_pipeline).to_list(100)
    
    # Get category names
    categories_data = []
    for cat in categories_result:
        if cat["_id"]:
            cat_doc = await db.categories.find_one({"category_id": cat["_id"]}, {"_id": 0})
            if cat_doc:
                categories_data.append({
                    "category_id": cat["_id"],
                    "name": cat_doc["name"],
                    "color": cat_doc["color"],
                    "total_brl": cat["total_brl"]
                })
        else:
            categories_data.append({
                "category_id": None,
                "name": "Sem categoria",
                "color": "#64748B",
                "total_brl": cat["total_brl"]
            })
    
    return {
        "monthly": {
            "total_brl": monthly.get("total_brl", 0),
            "total_usd": monthly.get("total_usd", 0),
            "count": monthly.get("count", 0)
        },
        "yearly": {
            "total_brl": yearly.get("total_brl", 0),
            "total_usd": yearly.get("total_usd", 0),
            "count": yearly.get("count", 0)
        },
        "categories": categories_data
    }

@api_router.get("/dashboard/monthly-chart")
async def get_monthly_chart(year: str, user: User = Depends(get_current_user)):
    """Get monthly spending data for a year"""
    months = []
    for month in range(1, 13):
        month_str = f"{year}-{str(month).zfill(2)}"
        pipeline = [
            {"$match": {
                "user_id": user.user_id,
                "date": {"$regex": f"^{month_str}"}
            }},
            {"$group": {
                "_id": None,
                "total_brl": {"$sum": "$value_brl"}
            }}
        ]
        result = await db.expenses.aggregate(pipeline).to_list(1)
        total = result[0]["total_brl"] if result else 0
        months.append({
            "month": month,
            "month_name": ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"][month - 1],
            "total_brl": total
        })
    
    return months

@api_router.get("/dashboard/category-chart")
async def get_category_chart(
    year: str,
    month: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get spending by category"""
    if month:
        date_regex = f"^{year}-{month.zfill(2)}"
    else:
        date_regex = f"^{year}"
    
    pipeline = [
        {"$match": {
            "user_id": user.user_id,
            "date": {"$regex": date_regex}
        }},
        {"$group": {
            "_id": "$category_id",
            "total_brl": {"$sum": "$value_brl"}
        }},
        {"$sort": {"total_brl": -1}}
    ]
    
    result = await db.expenses.aggregate(pipeline).to_list(100)
    
    chart_data = []
    for item in result:
        if item["_id"]:
            cat_doc = await db.categories.find_one({"category_id": item["_id"]}, {"_id": 0})
            if cat_doc:
                chart_data.append({
                    "category_id": item["_id"],
                    "name": cat_doc["name"],
                    "color": cat_doc["color"],
                    "total_brl": item["total_brl"]
                })
        else:
            chart_data.append({
                "category_id": None,
                "name": "Sem categoria",
                "color": "#64748B",
                "total_brl": item["total_brl"]
            })
    
    return chart_data

@api_router.get("/dashboard/goals-progress")
async def get_goals_progress(user: User = Depends(get_current_user)):
    """Get spending goals progress"""
    goals = await db.spending_goals.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).to_list(100)
    
    now = datetime.now(timezone.utc)
    month_prefix = now.strftime('%Y-%m')
    
    progress_data = []
    for goal in goals:
        pipeline = [
            {"$match": {
                "user_id": user.user_id,
                "category_id": goal["category_id"],
                "date": {"$regex": f"^{month_prefix}"}
            }},
            {"$group": {
                "_id": None,
                "total": {"$sum": "$value_brl"}
            }}
        ]
        result = await db.expenses.aggregate(pipeline).to_list(1)
        spent = result[0]["total"] if result else 0
        
        cat_doc = await db.categories.find_one(
            {"category_id": goal["category_id"]},
            {"_id": 0}
        )
        
        if cat_doc:
            progress_data.append({
                "goal_id": goal["goal_id"],
                "category_id": goal["category_id"],
                "category_name": cat_doc["name"],
                "category_color": cat_doc["color"],
                "monthly_limit": goal["monthly_limit"],
                "spent": spent,
                "percentage": min((spent / goal["monthly_limit"]) * 100, 100) if goal["monthly_limit"] > 0 else 0
            })
    
    return progress_data

# ==================== RECURRING EXPENSES DETECTION ====================

@api_router.get("/dashboard/recurring")
async def get_recurring_expenses(user: User = Depends(get_current_user)):
    """Detect recurring expenses based on description patterns"""
    # Get all expenses for the user
    expenses = await db.expenses.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("date", -1).to_list(1000)
    
    if not expenses:
        return []
    
    # Group expenses by description (normalized)
    from collections import defaultdict
    description_groups = defaultdict(list)
    
    for expense in expenses:
        # Normalize description: lowercase, remove extra spaces
        normalized = ' '.join(expense["description"].lower().split())
        description_groups[normalized].append(expense)
    
    recurring_expenses = []
    
    for description, group in description_groups.items():
        if len(group) >= 2:  # At least 2 occurrences
            # Sort by date
            group.sort(key=lambda x: x["date"])
            
            # Calculate average interval between expenses (in days)
            intervals = []
            for i in range(1, len(group)):
                try:
                    date1 = datetime.strptime(group[i-1]["date"], "%Y-%m-%d")
                    date2 = datetime.strptime(group[i]["date"], "%Y-%m-%d")
                    interval = (date2 - date1).days
                    if interval > 0:
                        intervals.append(interval)
                except:
                    pass
            
            if intervals:
                avg_interval = sum(intervals) / len(intervals)
                
                # Determine frequency
                if 25 <= avg_interval <= 35:
                    frequency = "Mensal"
                elif 80 <= avg_interval <= 100:
                    frequency = "Trimestral"
                elif 170 <= avg_interval <= 200:
                    frequency = "Semestral"
                elif 350 <= avg_interval <= 380:
                    frequency = "Anual"
                elif 12 <= avg_interval <= 18:
                    frequency = "Quinzenal"
                elif 5 <= avg_interval <= 9:
                    frequency = "Semanal"
                else:
                    frequency = f"~{int(avg_interval)} dias"
                
                # Calculate average value
                avg_value_brl = sum(e["value_brl"] for e in group) / len(group)
                total_value_brl = sum(e["value_brl"] for e in group)
                
                # Get category info
                category_id = group[0].get("category_id")
                category_name = "Sem categoria"
                category_color = "#64748B"
                if category_id:
                    cat_doc = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
                    if cat_doc:
                        category_name = cat_doc["name"]
                        category_color = cat_doc["color"]
                
                # Predict next occurrence
                last_date = datetime.strptime(group[-1]["date"], "%Y-%m-%d")
                next_expected = last_date + timedelta(days=int(avg_interval))
                
                recurring_expenses.append({
                    "description": group[0]["description"],  # Original description
                    "occurrences": len(group),
                    "frequency": frequency,
                    "avg_interval_days": round(avg_interval, 1),
                    "avg_value_brl": round(avg_value_brl, 2),
                    "total_value_brl": round(total_value_brl, 2),
                    "last_date": group[-1]["date"],
                    "next_expected": next_expected.strftime("%Y-%m-%d"),
                    "category_name": category_name,
                    "category_color": category_color
                })
    
    # Sort by occurrences (most frequent first)
    recurring_expenses.sort(key=lambda x: (-x["occurrences"], -x["total_value_brl"]))
    
    return recurring_expenses[:20]  # Return top 20 recurring expenses

# ==================== ROOT ROUTE ====================

@api_router.get("/")
async def root():
    return {"message": "Credit Card Expense Tracker API"}

# Include the router in the main app
app.include_router(api_router)

cors_origins = os.environ.get('CORS_ORIGINS', '*').split(',')

print("CORS_ORIGINS:", cors_origins)

# When credentials are included, cannot use wildcard origin
if cors_origins == ['*']:
    cors_origins = [
        "http://localhost:3000",
        "https://budget-buddy-3944.preview.emergentagent.com"
    ]

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
