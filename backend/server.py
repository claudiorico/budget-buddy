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
    category_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    # Plaintext fields (legacy / pre-migration)
    description: Optional[str] = None
    value_usd: Optional[float] = None
    value_brl: Optional[float] = None
    # Encrypted fields
    encrypted: bool = False
    description_enc: Optional[str] = None
    value_usd_enc: Optional[str] = None
    value_brl_enc: Optional[str] = None

class ExpenseCreate(BaseModel):
    date: str
    category_id: Optional[str] = None
    # Plaintext path (legacy)
    description: Optional[str] = None
    value_usd: Optional[float] = None
    value_brl: Optional[float] = None
    # Encrypted path
    encrypted: bool = False
    description_enc: Optional[str] = None
    value_usd_enc: Optional[str] = None
    value_brl_enc: Optional[str] = None

class ExpenseUpdate(BaseModel):
    date: Optional[str] = None
    category_id: Optional[str] = None
    description: Optional[str] = None
    value_usd: Optional[float] = None
    value_brl: Optional[float] = None
    encrypted: Optional[bool] = None
    description_enc: Optional[str] = None
    value_usd_enc: Optional[str] = None
    value_brl_enc: Optional[str] = None

class VaultSetupRequest(BaseModel):
    salt: str
    auth_verifier: str
    wrapped_dek: str
    recovery_salt: str
    wrapped_dek_recovery: str

class VaultRegenerateRecoveryRequest(BaseModel):
    new_recovery_salt: str
    new_wrapped_dek_recovery: str

class VaultRecoverRequest(BaseModel):
    new_salt: str
    new_auth_verifier: str
    new_wrapped_dek: str

class MigrationItem(BaseModel):
    expense_id: str
    description_enc: str
    value_usd_enc: str
    value_brl_enc: str

class MigrationRequest(BaseModel):
    items: List[MigrationItem]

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

# ==================== VAULT ROUTES ====================

@api_router.post("/vault/setup")
async def vault_setup(data: VaultSetupRequest, user: User = Depends(get_current_user)):
    """First-time vault setup — stores encrypted DEK and auth verifier"""
    existing = await db.vault_keys.find_one({"user_id": user.user_id})
    if existing:
        raise HTTPException(status_code=409, detail="Vault already configured")
    doc = {
        "user_id": user.user_id,
        "salt": data.salt,
        "auth_verifier": data.auth_verifier,
        "wrapped_dek": data.wrapped_dek,
        "recovery_salt": data.recovery_salt,
        "wrapped_dek_recovery": data.wrapped_dek_recovery,
        "migration_done": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.vault_keys.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/vault/key")
async def get_vault_key(user: User = Depends(get_current_user)):
    """Get encrypted vault parameters for client to unlock"""
    doc = await db.vault_keys.find_one({"user_id": user.user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Vault not found")
    return doc

@api_router.put("/vault/recover")
async def vault_recover(data: VaultRecoverRequest, user: User = Depends(get_current_user)):
    """Re-wrap DEK with new vault password after recovery key use"""
    existing = await db.vault_keys.find_one({"user_id": user.user_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Vault not found")
    await db.vault_keys.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "salt": data.new_salt,
            "auth_verifier": data.new_auth_verifier,
            "wrapped_dek": data.new_wrapped_dek
        }}
    )
    updated = await db.vault_keys.find_one({"user_id": user.user_id}, {"_id": 0})
    return updated

@api_router.put("/vault/recovery-key")
async def regenerate_recovery_key(data: VaultRegenerateRecoveryRequest, user: User = Depends(get_current_user)):
    """Replace recovery key wrap — called when user regenerates the 12-word mnemonic"""
    existing = await db.vault_keys.find_one({"user_id": user.user_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Vault not found")
    await db.vault_keys.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "recovery_salt": data.new_recovery_salt,
            "wrapped_dek_recovery": data.new_wrapped_dek_recovery,
        }}
    )
    updated = await db.vault_keys.find_one({"user_id": user.user_id}, {"_id": 0})
    return updated

@api_router.patch("/vault/migration-done")
async def mark_migration_done(user: User = Depends(get_current_user)):
    """Mark that the user's plaintext expenses have been migrated to encrypted"""
    await db.vault_keys.update_one(
        {"user_id": user.user_id},
        {"$set": {"migration_done": True}}
    )
    return {"ok": True}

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
    """Create a new expense (plaintext or encrypted)"""
    expense_doc = {
        "expense_id": f"exp_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "date": data.date,
        "category_id": data.category_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "encrypted": data.encrypted,
    }
    if data.encrypted:
        expense_doc["description_enc"] = data.description_enc
        expense_doc["value_usd_enc"] = data.value_usd_enc
        expense_doc["value_brl_enc"] = data.value_brl_enc
        expense_doc["description"] = None
        expense_doc["value_usd"] = None
        expense_doc["value_brl"] = None
    else:
        expense_doc["description"] = data.description
        expense_doc["value_usd"] = data.value_usd
        expense_doc["value_brl"] = data.value_brl
    await db.expenses.insert_one(expense_doc)

    # Check spending goals only for plaintext expenses (encrypted = client handles)
    if not data.encrypted:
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

@api_router.post("/expenses/migrate")
async def migrate_expenses(data: MigrationRequest, user: User = Depends(get_current_user)):
    """Batch-encrypt existing plaintext expenses (migration). Max 200 per call."""
    if len(data.items) > 200:
        raise HTTPException(status_code=400, detail="Max 200 items per batch")
    migrated = 0
    for item in data.items:
        result = await db.expenses.update_one(
            {"expense_id": item.expense_id, "user_id": user.user_id},
            {"$set": {
                "encrypted": True,
                "description_enc": item.description_enc,
                "value_usd_enc": item.value_usd_enc,
                "value_brl_enc": item.value_brl_enc,
                "description": None,
                "value_usd": None,
                "value_brl": None,
            }}
        )
        if result.matched_count:
            migrated += 1
    return {"migrated": migrated, "total": len(data.items)}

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

# ==================== DASHBOARD ROUTES (deprecated — aggregation moved to client) ====================

_DEPRECATION_REASON = "Client-side aggregation required for zero-knowledge encrypted data"

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(response: Response, user: User = Depends(get_current_user)):
    response.headers["Deprecation"] = "true"
    response.headers["X-Deprecation-Reason"] = _DEPRECATION_REASON
    return {
        "monthly": {"total_brl": 0, "total_usd": 0, "count": 0},
        "yearly": {"total_brl": 0, "total_usd": 0, "count": 0},
        "categories": []
    }

@api_router.get("/dashboard/monthly-chart")
async def get_monthly_chart(year: str, response: Response, user: User = Depends(get_current_user)):
    response.headers["Deprecation"] = "true"
    response.headers["X-Deprecation-Reason"] = _DEPRECATION_REASON
    return []

@api_router.get("/dashboard/category-chart")
async def get_category_chart(year: str, response: Response, month: Optional[str] = None, user: User = Depends(get_current_user)):
    response.headers["Deprecation"] = "true"
    response.headers["X-Deprecation-Reason"] = _DEPRECATION_REASON
    return []

@api_router.get("/dashboard/goals-progress")
async def get_goals_progress(response: Response, user: User = Depends(get_current_user)):
    response.headers["Deprecation"] = "true"
    response.headers["X-Deprecation-Reason"] = _DEPRECATION_REASON
    return []

@api_router.get("/dashboard/recurring")
async def get_recurring_expenses(response: Response, user: User = Depends(get_current_user)):
    response.headers["Deprecation"] = "true"
    response.headers["X-Deprecation-Reason"] = _DEPRECATION_REASON
    return []

# ==================== ROOT ROUTE ====================

@api_router.get("/")
async def root():
    return {"message": "Credit Card Expense Tracker API"}

# Include the router in the main app
app.include_router(api_router)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
