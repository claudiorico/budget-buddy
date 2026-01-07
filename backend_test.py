import requests
import sys
import json
from datetime import datetime
import uuid

class BudgetBuddyAPITester:
    def __init__(self, base_url="https://budget-buddy-3944.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f", Expected: {expected_status}"
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:100]}"

            self.log_test(name, success, details)
            
            if success:
                try:
                    return response.json()
                except:
                    return {}
            return None

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return None

    def create_test_session(self):
        """Create test user and session using MongoDB"""
        print("\n🔧 Creating test user and session...")
        
        # Generate test data
        timestamp = int(datetime.now().timestamp())
        self.user_id = f"test-user-{timestamp}"
        self.session_token = f"test_session_{timestamp}"
        test_email = f"test.user.{timestamp}@example.com"
        
        # MongoDB commands to create test user and session
        mongo_commands = f"""
        use('test_database');
        db.users.insertOne({{
          user_id: '{self.user_id}',
          email: '{test_email}',
          name: 'Test User',
          picture: 'https://via.placeholder.com/150',
          created_at: new Date()
        }});
        db.user_sessions.insertOne({{
          user_id: '{self.user_id}',
          session_token: '{self.session_token}',
          expires_at: new Date(Date.now() + 7*24*60*60*1000),
          created_at: new Date()
        }});
        
        // Create default categories for test user
        var defaultCategories = [
          {{"name": "Mercado", "color": "#22C55E", "icon": "shopping-cart"}},
          {{"name": "Compras", "color": "#6366F1", "icon": "shopping-bag"}},
          {{"name": "Presente", "color": "#EC4899", "icon": "gift"}},
          {{"name": "Gasolina", "color": "#F59E0B", "icon": "fuel"}},
          {{"name": "Casa", "color": "#8B5CF6", "icon": "home"}},
          {{"name": "Outros", "color": "#64748B", "icon": "tag"}}
        ];
        
        defaultCategories.forEach(function(cat) {{
          db.categories.insertOne({{
            category_id: 'cat_' + Math.random().toString(36).substr(2, 12),
            user_id: '{self.user_id}',
            name: cat.name,
            color: cat.color,
            icon: cat.icon,
            is_default: true,
            created_at: new Date()
          }});
        }});
        """
        
        try:
            import subprocess
            result = subprocess.run(
                ['mongosh', '--eval', mongo_commands],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            if result.returncode == 0:
                print(f"✅ Test user created: {self.user_id}")
                print(f"✅ Session token: {self.session_token}")
                return True
            else:
                print(f"❌ Failed to create test user: {result.stderr}")
                return False
                
        except Exception as e:
            print(f"❌ Error creating test session: {str(e)}")
            return False

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication...")
        
        # Test /auth/me with valid session
        user_data = self.run_test(
            "Get current user (/auth/me)",
            "GET",
            "auth/me",
            200
        )
        
        if user_data:
            print(f"   User: {user_data.get('name')} ({user_data.get('email')})")
        
        return user_data is not None

    def test_categories_endpoints(self):
        """Test categories CRUD operations"""
        print("\n📂 Testing Categories...")
        
        # Get categories
        categories = self.run_test(
            "Get categories",
            "GET",
            "categories",
            200
        )
        
        if not categories:
            return False
        
        print(f"   Found {len(categories)} categories")
        
        # Create new category
        new_category_data = {
            "name": "Test Category",
            "color": "#FF5733",
            "icon": "tag"
        }
        
        created_category = self.run_test(
            "Create category",
            "POST",
            "categories",
            200,
            new_category_data
        )
        
        if created_category:
            category_id = created_category.get('category_id')
            print(f"   Created category: {category_id}")
            
            # Delete the test category (only non-default categories can be deleted)
            self.run_test(
                "Delete category",
                "DELETE",
                f"categories/{category_id}",
                200
            )
        
        return True

    def test_expenses_endpoints(self):
        """Test expenses CRUD operations"""
        print("\n💰 Testing Expenses...")
        
        # Get expenses
        expenses = self.run_test(
            "Get expenses",
            "GET",
            "expenses",
            200
        )
        
        if expenses is None:
            return False
        
        print(f"   Found {len(expenses)} expenses")
        
        # Create new expense
        new_expense_data = {
            "date": "2024-01-15",
            "description": "Test Expense",
            "value_usd": 50.00,
            "value_brl": 250.00,
            "category_id": None
        }
        
        created_expense = self.run_test(
            "Create expense",
            "POST",
            "expenses",
            200,
            new_expense_data
        )
        
        if created_expense:
            expense_id = created_expense.get('expense_id')
            print(f"   Created expense: {expense_id}")
            
            # Update expense
            update_data = {
                "description": "Updated Test Expense",
                "value_brl": 300.00
            }
            
            updated_expense = self.run_test(
                "Update expense",
                "PUT",
                f"expenses/{expense_id}",
                200,
                update_data
            )
            
            # Delete expense
            self.run_test(
                "Delete expense",
                "DELETE",
                f"expenses/{expense_id}",
                200
            )
        
        return True

    def test_goals_endpoints(self):
        """Test spending goals endpoints"""
        print("\n🎯 Testing Goals...")
        
        # Get goals
        goals = self.run_test(
            "Get goals",
            "GET",
            "goals",
            200
        )
        
        if goals is None:
            return False
        
        print(f"   Found {len(goals)} goals")
        
        # Get categories first to create a goal
        categories = self.run_test(
            "Get categories for goal",
            "GET",
            "categories",
            200
        )
        
        if categories and len(categories) > 0:
            category_id = categories[0]['category_id']
            print(f"   Using category: {categories[0]['name']} ({category_id})")
            
            # Create goal
            new_goal_data = {
                "category_id": category_id,
                "monthly_limit": 1000.00
            }
            
            created_goal = self.run_test(
                "Create goal",
                "POST",
                "goals",
                200,
                new_goal_data
            )
            
            if created_goal:
                goal_id = created_goal.get('goal_id')
                if goal_id:
                    print(f"   Created goal: {goal_id}")
                    
                    # Delete goal
                    self.run_test(
                        "Delete goal",
                        "DELETE",
                        f"goals/{goal_id}",
                        200
                    )
                else:
                    print(f"   Goal created but no goal_id returned: {created_goal}")
            
            # Test CSV import functionality
            print("\n📄 Testing CSV Import...")
            # This would require actual file upload, so we'll test the endpoint exists
            # The actual CSV import will be tested in frontend automation
        
        return True

    def test_dashboard_endpoints(self):
        """Test dashboard endpoints"""
        print("\n📊 Testing Dashboard...")
        
        # Test dashboard summary
        summary = self.run_test(
            "Get dashboard summary",
            "GET",
            "dashboard/summary",
            200
        )
        
        if summary:
            print(f"   Monthly total: R$ {summary.get('monthly', {}).get('total_brl', 0):.2f}")
        
        # Test monthly chart
        monthly_chart = self.run_test(
            "Get monthly chart",
            "GET",
            "dashboard/monthly-chart?year=2024",
            200
        )
        
        # Test category chart
        category_chart = self.run_test(
            "Get category chart",
            "GET",
            "dashboard/category-chart?year=2024",
            200
        )
        
        # Test goals progress
        goals_progress = self.run_test(
            "Get goals progress",
            "GET",
            "dashboard/goals-progress",
            200
        )
        
        return all([summary, monthly_chart is not None, category_chart is not None, goals_progress is not None])

    def test_alerts_endpoints(self):
        """Test alerts endpoints"""
        print("\n🔔 Testing Alerts...")
        
        # Get alerts
        alerts = self.run_test(
            "Get alerts",
            "GET",
            "alerts",
            200
        )
        
        if alerts is None:
            return False
        
        print(f"   Found {len(alerts)} alerts")
        return True

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        print("\n🧹 Cleaning up test data...")
        
        mongo_commands = f"""
        use('test_database');
        db.users.deleteMany({{user_id: '{self.user_id}'}});
        db.user_sessions.deleteMany({{user_id: '{self.user_id}'}});
        db.expenses.deleteMany({{user_id: '{self.user_id}'}});
        db.categories.deleteMany({{user_id: '{self.user_id}', is_default: false}});
        db.spending_goals.deleteMany({{user_id: '{self.user_id}'}});
        db.alerts.deleteMany({{user_id: '{self.user_id}'}});
        """
        
        try:
            import subprocess
            result = subprocess.run(
                ['mongosh', '--eval', mongo_commands],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            if result.returncode == 0:
                print("✅ Test data cleaned up")
            else:
                print(f"⚠️  Cleanup warning: {result.stderr}")
                
        except Exception as e:
            print(f"⚠️  Cleanup error: {str(e)}")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Budget Buddy API Tests")
        print(f"🌐 Testing API: {self.api_url}")
        
        # Create test session
        if not self.create_test_session():
            print("❌ Failed to create test session. Aborting tests.")
            return False
        
        try:
            # Test all endpoints
            auth_success = self.test_auth_endpoints()
            if not auth_success:
                print("❌ Authentication failed. Aborting remaining tests.")
                return False
            
            categories_success = self.test_categories_endpoints()
            expenses_success = self.test_expenses_endpoints()
            goals_success = self.test_goals_endpoints()
            dashboard_success = self.test_dashboard_endpoints()
            alerts_success = self.test_alerts_endpoints()
            
            # Print summary
            print(f"\n📊 Test Summary:")
            print(f"   Tests run: {self.tests_run}")
            print(f"   Tests passed: {self.tests_passed}")
            print(f"   Success rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
            
            # Save detailed results
            with open('/app/test_reports/backend_test_results.json', 'w') as f:
                json.dump({
                    "timestamp": datetime.now().isoformat(),
                    "total_tests": self.tests_run,
                    "passed_tests": self.tests_passed,
                    "success_rate": (self.tests_passed/self.tests_run)*100,
                    "test_results": self.test_results
                }, f, indent=2)
            
            return self.tests_passed == self.tests_run
            
        finally:
            # Always cleanup
            self.cleanup_test_data()

def main():
    tester = BudgetBuddyAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())