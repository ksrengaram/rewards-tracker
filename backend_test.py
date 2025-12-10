import requests
import sys
import json
from datetime import datetime, timedelta

class CouponTrackerAPITester:
    def __init__(self, base_url="https://deal-expire-manager.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_user_email = f"test_user_{datetime.now().strftime('%H%M%S')}@example.com"
        self.test_user_password = "TestPass123!"
        self.test_user_name = "Test User"
        self.created_coupon_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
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
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_user_registration(self):
        """Test user registration"""
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": self.test_user_email,
                "password": self.test_user_password,
                "name": self.test_user_name
            }
        )
        if success and 'token' in response:
            self.token = response['token']
            print(f"   Registered user: {response.get('user', {}).get('email')}")
            return True
        return False

    def test_user_login(self):
        """Test user login with correct credentials"""
        success, response = self.run_test(
            "User Login (Valid Credentials)",
            "POST",
            "auth/login",
            200,
            data={
                "email": self.test_user_email,
                "password": self.test_user_password
            }
        )
        if success and 'token' in response:
            self.token = response['token']
            print(f"   Logged in user: {response.get('user', {}).get('email')}")
            return True
        return False

    def test_invalid_login(self):
        """Test login with incorrect credentials"""
        success, _ = self.run_test(
            "User Login (Invalid Credentials)",
            "POST",
            "auth/login",
            401,
            data={
                "email": self.test_user_email,
                "password": "wrongpassword"
            }
        )
        return success

    def test_get_user_profile(self):
        """Test getting current user profile"""
        success, response = self.run_test(
            "Get User Profile",
            "GET",
            "auth/me",
            200
        )
        if success:
            print(f"   User profile: {response.get('name')} ({response.get('email')})")
        return success

    def test_create_coupon(self):
        """Test creating a new coupon"""
        expiry_date = (datetime.now() + timedelta(days=15)).isoformat()
        coupon_data = {
            "card_name": "Test Chase Sapphire",
            "description": "Test coupon for API testing",
            "expiry_date": expiry_date,
            "cost": 150.00,
            "category": "Travel",
            "usage_limits": "One time use",
            "terms": "Test terms and conditions"
        }
        
        success, response = self.run_test(
            "Create Coupon",
            "POST",
            "coupons",
            200,
            data=coupon_data
        )
        if success and 'id' in response:
            self.created_coupon_id = response['id']
            print(f"   Created coupon ID: {self.created_coupon_id}")
        return success

    def test_get_all_coupons(self):
        """Test getting all coupons for user"""
        success, response = self.run_test(
            "Get All Coupons",
            "GET",
            "coupons",
            200
        )
        if success:
            print(f"   Found {len(response)} coupons")
        return success

    def test_get_single_coupon(self):
        """Test getting a single coupon by ID"""
        if not self.created_coupon_id:
            print("❌ No coupon ID available for single coupon test")
            return False
            
        success, response = self.run_test(
            "Get Single Coupon",
            "GET",
            f"coupons/{self.created_coupon_id}",
            200
        )
        if success:
            print(f"   Retrieved coupon: {response.get('card_name')}")
        return success

    def test_update_coupon(self):
        """Test updating an existing coupon"""
        if not self.created_coupon_id:
            print("❌ No coupon ID available for update test")
            return False
            
        update_data = {
            "card_name": "Updated Chase Sapphire",
            "cost": 200.00,
            "category": "Updated Travel"
        }
        
        success, response = self.run_test(
            "Update Coupon",
            "PUT",
            f"coupons/{self.created_coupon_id}",
            200,
            data=update_data
        )
        if success:
            print(f"   Updated coupon: {response.get('card_name')} - ${response.get('cost')}")
        return success

    def test_delete_coupon(self):
        """Test deleting a coupon"""
        if not self.created_coupon_id:
            print("❌ No coupon ID available for delete test")
            return False
            
        success, response = self.run_test(
            "Delete Coupon",
            "DELETE",
            f"coupons/{self.created_coupon_id}",
            200
        )
        if success:
            print(f"   Deleted coupon successfully")
        return success

    def test_unauthorized_access(self):
        """Test accessing protected endpoints without token"""
        # Temporarily remove token
        original_token = self.token
        self.token = None
        
        success, _ = self.run_test(
            "Unauthorized Access (No Token)",
            "GET",
            "coupons",
            401
        )
        
        # Restore token
        self.token = original_token
        return success

def main():
    print("🚀 Starting Coupon Tracker API Tests")
    print("=" * 50)
    
    tester = CouponTrackerAPITester()
    
    # Test sequence
    tests = [
        ("User Registration", tester.test_user_registration),
        ("Invalid Login", tester.test_invalid_login),
        ("Valid Login", tester.test_user_login),
        ("Get User Profile", tester.test_get_user_profile),
        ("Create Coupon", tester.test_create_coupon),
        ("Get All Coupons", tester.test_get_all_coupons),
        ("Get Single Coupon", tester.test_get_single_coupon),
        ("Update Coupon", tester.test_update_coupon),
        ("Delete Coupon", tester.test_delete_coupon),
        ("Unauthorized Access", tester.test_unauthorized_access),
    ]
    
    failed_tests = []
    
    for test_name, test_func in tests:
        try:
            if not test_func():
                failed_tests.append(test_name)
        except Exception as e:
            print(f"❌ {test_name} failed with exception: {str(e)}")
            failed_tests.append(test_name)
    
    # Print results
    print("\n" + "=" * 50)
    print("📊 TEST RESULTS")
    print("=" * 50)
    print(f"Tests run: {tester.tests_run}")
    print(f"Tests passed: {tester.tests_passed}")
    print(f"Tests failed: {len(failed_tests)}")
    print(f"Success rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if failed_tests:
        print(f"\n❌ Failed tests: {', '.join(failed_tests)}")
        return 1
    else:
        print("\n✅ All tests passed!")
        return 0

if __name__ == "__main__":
    sys.exit(main())