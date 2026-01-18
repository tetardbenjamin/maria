#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Habit Tracker
Tests all authentication, user management, habits, and follow system endpoints
"""

import requests
import json
from datetime import datetime, timezone
import uuid
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/frontend/.env')

# Get backend URL from frontend env
BACKEND_URL = os.getenv('EXPO_PUBLIC_BACKEND_URL', 'http://localhost:8001')
API_BASE = f"{BACKEND_URL}/api"

print(f"Testing backend at: {API_BASE}")

class HabitTrackerTester:
    def __init__(self):
        self.session = requests.Session()
        self.user1_token = None
        self.user2_token = None
        self.user1_data = None
        self.user2_data = None
        self.test_habits = []
        self.test_results = {
            'passed': 0,
            'failed': 0,
            'errors': []
        }

    def log_result(self, test_name, success, message=""):
        if success:
            print(f"✅ {test_name}")
            self.test_results['passed'] += 1
        else:
            print(f"❌ {test_name}: {message}")
            self.test_results['failed'] += 1
            self.test_results['errors'].append(f"{test_name}: {message}")

    def test_auth_register(self):
        """Test user registration"""
        print("\n=== Testing Authentication - Register ===")
        
        # Test user 1
        user1_email = f"testuser1_{uuid.uuid4().hex[:8]}@example.com"
        user1_data = {
            "email": user1_email,
            "password": "SecurePass123!",
            "name": "Alice Johnson"
        }
        
        try:
            response = self.session.post(f"{API_BASE}/auth/register", json=user1_data)
            if response.status_code == 200:
                data = response.json()
                if 'token' in data and 'user' in data:
                    self.user1_token = data['token']
                    self.user1_data = data['user']
                    self.log_result("User 1 Registration", True)
                else:
                    self.log_result("User 1 Registration", False, "Missing token or user in response")
            else:
                self.log_result("User 1 Registration", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("User 1 Registration", False, f"Exception: {str(e)}")

        # Test user 2
        user2_email = f"testuser2_{uuid.uuid4().hex[:8]}@example.com"
        user2_data = {
            "email": user2_email,
            "password": "AnotherPass456!",
            "name": "Bob Smith"
        }
        
        try:
            response = self.session.post(f"{API_BASE}/auth/register", json=user2_data)
            if response.status_code == 200:
                data = response.json()
                if 'token' in data and 'user' in data:
                    self.user2_token = data['token']
                    self.user2_data = data['user']
                    self.log_result("User 2 Registration", True)
                else:
                    self.log_result("User 2 Registration", False, "Missing token or user in response")
            else:
                self.log_result("User 2 Registration", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("User 2 Registration", False, f"Exception: {str(e)}")

        # Test duplicate email registration
        try:
            response = self.session.post(f"{API_BASE}/auth/register", json=user1_data)
            if response.status_code == 400:
                self.log_result("Duplicate Email Registration (should fail)", True)
            else:
                self.log_result("Duplicate Email Registration (should fail)", False, f"Expected 400, got {response.status_code}")
        except Exception as e:
            self.log_result("Duplicate Email Registration (should fail)", False, f"Exception: {str(e)}")

    def test_auth_login(self):
        """Test user login"""
        print("\n=== Testing Authentication - Login ===")
        
        if not self.user1_data:
            self.log_result("Login Test", False, "No user data available for login test")
            return

        login_data = {
            "email": self.user1_data['email'],
            "password": "SecurePass123!"
        }
        
        try:
            response = self.session.post(f"{API_BASE}/auth/login", json=login_data)
            if response.status_code == 200:
                data = response.json()
                if 'token' in data and 'user' in data:
                    self.log_result("User Login", True)
                else:
                    self.log_result("User Login", False, "Missing token or user in response")
            else:
                self.log_result("User Login", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("User Login", False, f"Exception: {str(e)}")

        # Test invalid credentials
        invalid_login = {
            "email": self.user1_data['email'],
            "password": "WrongPassword"
        }
        
        try:
            response = self.session.post(f"{API_BASE}/auth/login", json=invalid_login)
            if response.status_code == 401:
                self.log_result("Invalid Login (should fail)", True)
            else:
                self.log_result("Invalid Login (should fail)", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_result("Invalid Login (should fail)", False, f"Exception: {str(e)}")

    def test_auth_me(self):
        """Test get current user"""
        print("\n=== Testing Authentication - Get Me ===")
        
        if not self.user1_token:
            self.log_result("Get Me Test", False, "No token available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}
        
        try:
            response = self.session.get(f"{API_BASE}/auth/me", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if 'user_id' in data and 'email' in data:
                    self.log_result("Get Current User", True)
                else:
                    self.log_result("Get Current User", False, "Missing user data in response")
            else:
                self.log_result("Get Current User", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Get Current User", False, f"Exception: {str(e)}")

        # Test without token
        try:
            response = self.session.get(f"{API_BASE}/auth/me")
            if response.status_code == 401:
                self.log_result("Get Me Without Token (should fail)", True)
            else:
                self.log_result("Get Me Without Token (should fail)", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_result("Get Me Without Token (should fail)", False, f"Exception: {str(e)}")

    def test_user_profile_update(self):
        """Test user profile update"""
        print("\n=== Testing User Profile Update ===")
        
        if not self.user1_token:
            self.log_result("Profile Update Test", False, "No token available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}
        update_data = {
            "name": "Alice Johnson Updated",
            "bio": "I love building healthy habits! This is my journey to a better life.",
            "profile_image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A"
        }
        
        try:
            response = self.session.put(f"{API_BASE}/users/me", json=update_data, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if data.get('name') == update_data['name'] and data.get('bio') == update_data['bio']:
                    self.log_result("Profile Update", True)
                else:
                    self.log_result("Profile Update", False, "Updated data not reflected in response")
            else:
                self.log_result("Profile Update", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Profile Update", False, f"Exception: {str(e)}")

        # Test bio length limit (300 chars)
        long_bio = "A" * 350  # 350 characters
        long_bio_data = {"bio": long_bio}
        
        try:
            response = self.session.put(f"{API_BASE}/users/me", json=long_bio_data, headers=headers)
            if response.status_code == 200:
                data = response.json()
                if len(data.get('bio', '')) <= 300:
                    self.log_result("Bio Length Limit (300 chars)", True)
                else:
                    self.log_result("Bio Length Limit (300 chars)", False, f"Bio length: {len(data.get('bio', ''))}")
            else:
                self.log_result("Bio Length Limit (300 chars)", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Bio Length Limit (300 chars)", False, f"Exception: {str(e)}")

    def test_habits_crud(self):
        """Test habits CRUD operations"""
        print("\n=== Testing Habits CRUD ===")
        
        if not self.user1_token:
            self.log_result("Habits CRUD Test", False, "No token available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}

        # Create habits
        habits_to_create = [
            {"name": "Morning Exercise"},
            {"name": "Read 30 minutes"},
            {"name": "Drink 8 glasses of water"}
        ]

        for habit_data in habits_to_create:
            try:
                response = self.session.post(f"{API_BASE}/habits", json=habit_data, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    if 'habit_id' in data and data.get('name') == habit_data['name']:
                        self.test_habits.append(data)
                        self.log_result(f"Create Habit: {habit_data['name']}", True)
                    else:
                        self.log_result(f"Create Habit: {habit_data['name']}", False, "Invalid response data")
                else:
                    self.log_result(f"Create Habit: {habit_data['name']}", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_result(f"Create Habit: {habit_data['name']}", False, f"Exception: {str(e)}")

        # Get all habits
        try:
            response = self.session.get(f"{API_BASE}/habits", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) >= len(habits_to_create):
                    self.log_result("Get All Habits", True)
                else:
                    self.log_result("Get All Habits", False, f"Expected at least {len(habits_to_create)} habits, got {len(data) if isinstance(data, list) else 'invalid response'}")
            else:
                self.log_result("Get All Habits", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Get All Habits", False, f"Exception: {str(e)}")

        # Update a habit
        if self.test_habits:
            habit_to_update = self.test_habits[0]
            update_data = {"name": "Morning Exercise - Updated"}
            
            try:
                response = self.session.put(f"{API_BASE}/habits/{habit_to_update['habit_id']}", json=update_data, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('name') == update_data['name']:
                        self.log_result("Update Habit", True)
                    else:
                        self.log_result("Update Habit", False, "Updated name not reflected")
                else:
                    self.log_result("Update Habit", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("Update Habit", False, f"Exception: {str(e)}")

        # Delete a habit
        if len(self.test_habits) > 1:
            habit_to_delete = self.test_habits[-1]
            
            try:
                response = self.session.delete(f"{API_BASE}/habits/{habit_to_delete['habit_id']}", headers=headers)
                if response.status_code == 200:
                    self.log_result("Delete Habit", True)
                    self.test_habits.pop()  # Remove from our list
                else:
                    self.log_result("Delete Habit", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("Delete Habit", False, f"Exception: {str(e)}")

    def test_habit_completion_and_scoring(self):
        """Test habit completion and scoring system"""
        print("\n=== Testing Habit Completion & Scoring ===")
        
        if not self.user1_token or not self.test_habits:
            self.log_result("Habit Completion Test", False, "No token or habits available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        # Get initial stats
        try:
            response = self.session.get(f"{API_BASE}/stats/today", headers=headers)
            if response.status_code == 200:
                initial_stats = response.json()
                self.log_result("Get Today's Stats", True)
            else:
                self.log_result("Get Today's Stats", False, f"Status: {response.status_code}")
                return
        except Exception as e:
            self.log_result("Get Today's Stats", False, f"Exception: {str(e)}")
            return

        # Complete all habits for today
        for habit in self.test_habits:
            try:
                response = self.session.post(f"{API_BASE}/habits/{habit['habit_id']}/complete?date={today}", headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('completed') == True:
                        self.log_result(f"Complete Habit: {habit['name']}", True)
                    else:
                        self.log_result(f"Complete Habit: {habit['name']}", False, "Completion not reflected")
                else:
                    self.log_result(f"Complete Habit: {habit['name']}", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_result(f"Complete Habit: {habit['name']}", False, f"Exception: {str(e)}")

        # Check updated stats (should show 100% completion)
        try:
            response = self.session.get(f"{API_BASE}/stats/today", headers=headers)
            if response.status_code == 200:
                final_stats = response.json()
                if final_stats.get('percentage') == 100.0:
                    self.log_result("All Habits Completed (100%)", True)
                else:
                    self.log_result("All Habits Completed (100%)", False, f"Expected 100%, got {final_stats.get('percentage')}")
            else:
                self.log_result("All Habits Completed (100%)", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("All Habits Completed (100%)", False, f"Exception: {str(e)}")

        # Test habit completion toggle (uncomplete one habit)
        if self.test_habits:
            habit = self.test_habits[0]
            try:
                response = self.session.post(f"{API_BASE}/habits/{habit['habit_id']}/complete?date={today}", headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('completed') == False:
                        self.log_result("Toggle Habit Completion (uncomplete)", True)
                    else:
                        self.log_result("Toggle Habit Completion (uncomplete)", False, "Toggle not working")
                else:
                    self.log_result("Toggle Habit Completion (uncomplete)", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_result("Toggle Habit Completion (uncomplete)", False, f"Exception: {str(e)}")

        # Get completions for today
        try:
            response = self.session.get(f"{API_BASE}/habits/completions/{today}", headers=headers)
            if response.status_code == 200:
                completions = response.json()
                if isinstance(completions, list):
                    self.log_result("Get Completions for Date", True)
                else:
                    self.log_result("Get Completions for Date", False, "Invalid response format")
            else:
                self.log_result("Get Completions for Date", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Get Completions for Date", False, f"Exception: {str(e)}")

    def test_user_search(self):
        """Test user search functionality"""
        print("\n=== Testing User Search ===")
        
        if not self.user1_token or not self.user2_data:
            self.log_result("User Search Test", False, "No token or second user available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}

        # Search for user 2
        search_query = self.user2_data['name'].split()[0]  # First name
        
        try:
            response = self.session.get(f"{API_BASE}/users/search?q={search_query}", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    # Check if user 2 is in results
                    found_user2 = any(user.get('user_id') == self.user2_data['user_id'] for user in data)
                    if found_user2:
                        self.log_result("Search Users", True)
                    else:
                        self.log_result("Search Users", False, "Target user not found in search results")
                else:
                    self.log_result("Search Users", False, "No search results returned")
            else:
                self.log_result("Search Users", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Search Users", False, f"Exception: {str(e)}")

    def test_follow_system(self):
        """Test follow/unfollow system"""
        print("\n=== Testing Follow System ===")
        
        if not self.user1_token or not self.user2_token or not self.user2_data:
            self.log_result("Follow System Test", False, "Missing tokens or user data")
            return

        headers1 = {"Authorization": f"Bearer {self.user1_token}"}
        headers2 = {"Authorization": f"Bearer {self.user2_token}"}

        # User 1 follows User 2
        try:
            response = self.session.post(f"{API_BASE}/follow/{self.user2_data['user_id']}", headers=headers1)
            if response.status_code == 200:
                self.log_result("Follow User", True)
            else:
                self.log_result("Follow User", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("Follow User", False, f"Exception: {str(e)}")

        # Test duplicate follow (should fail)
        try:
            response = self.session.post(f"{API_BASE}/follow/{self.user2_data['user_id']}", headers=headers1)
            if response.status_code == 400:
                self.log_result("Duplicate Follow (should fail)", True)
            else:
                self.log_result("Duplicate Follow (should fail)", False, f"Expected 400, got {response.status_code}")
        except Exception as e:
            self.log_result("Duplicate Follow (should fail)", False, f"Exception: {str(e)}")

        # Get followers list for User 2
        try:
            response = self.session.get(f"{API_BASE}/followers", headers=headers2)
            if response.status_code == 200:
                followers = response.json()
                if isinstance(followers, list) and len(followers) > 0:
                    # Check if user 1 is in followers
                    found_user1 = any(user.get('user_id') == self.user1_data['user_id'] for user in followers)
                    if found_user1:
                        self.log_result("Get Followers List", True)
                    else:
                        self.log_result("Get Followers List", False, "Follower not found in list")
                else:
                    self.log_result("Get Followers List", False, "No followers returned")
            else:
                self.log_result("Get Followers List", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Get Followers List", False, f"Exception: {str(e)}")

        # Get following list for User 1
        try:
            response = self.session.get(f"{API_BASE}/following", headers=headers1)
            if response.status_code == 200:
                following = response.json()
                if isinstance(following, list) and len(following) > 0:
                    # Check if user 2 is in following
                    found_user2 = any(user.get('user_id') == self.user2_data['user_id'] for user in following)
                    if found_user2:
                        self.log_result("Get Following List", True)
                    else:
                        self.log_result("Get Following List", False, "Following user not found in list")
                else:
                    self.log_result("Get Following List", False, "No following users returned")
            else:
                self.log_result("Get Following List", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Get Following List", False, f"Exception: {str(e)}")

        # Get public profile (should show is_following: true)
        try:
            response = self.session.get(f"{API_BASE}/users/{self.user2_data['user_id']}", headers=headers1)
            if response.status_code == 200:
                profile = response.json()
                if profile.get('is_following') == True:
                    self.log_result("Public Profile Shows Following Status", True)
                else:
                    self.log_result("Public Profile Shows Following Status", False, f"is_following: {profile.get('is_following')}")
            else:
                self.log_result("Public Profile Shows Following Status", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Public Profile Shows Following Status", False, f"Exception: {str(e)}")

        # Unfollow User 2
        try:
            response = self.session.delete(f"{API_BASE}/follow/{self.user2_data['user_id']}", headers=headers1)
            if response.status_code == 200:
                self.log_result("Unfollow User", True)
            else:
                self.log_result("Unfollow User", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Unfollow User", False, f"Exception: {str(e)}")

        # Test unfollow non-existing follow (should fail)
        try:
            response = self.session.delete(f"{API_BASE}/follow/{self.user2_data['user_id']}", headers=headers1)
            if response.status_code == 404:
                self.log_result("Unfollow Non-existing (should fail)", True)
            else:
                self.log_result("Unfollow Non-existing (should fail)", False, f"Expected 404, got {response.status_code}")
        except Exception as e:
            self.log_result("Unfollow Non-existing (should fail)", False, f"Exception: {str(e)}")

    def test_auth_logout(self):
        """Test user logout"""
        print("\n=== Testing Authentication - Logout ===")
        
        if not self.user1_token:
            self.log_result("Logout Test", False, "No token available")
            return

        headers = {"Authorization": f"Bearer {self.user1_token}"}
        
        try:
            response = self.session.post(f"{API_BASE}/auth/logout", headers=headers)
            if response.status_code == 200:
                self.log_result("User Logout", True)
            else:
                self.log_result("User Logout", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("User Logout", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Habit Tracker Backend API Tests")
        print("=" * 60)
        
        # Test authentication
        self.test_auth_register()
        self.test_auth_login()
        self.test_auth_me()
        
        # Test user profile
        self.test_user_profile_update()
        
        # Test habits
        self.test_habits_crud()
        self.test_habit_completion_and_scoring()
        
        # Test user search and follow system
        self.test_user_search()
        self.test_follow_system()
        
        # Test logout
        self.test_auth_logout()
        
        # Print summary
        print("\n" + "=" * 60)
        print("🏁 TEST SUMMARY")
        print("=" * 60)
        print(f"✅ Passed: {self.test_results['passed']}")
        print(f"❌ Failed: {self.test_results['failed']}")
        
        if self.test_results['errors']:
            print("\n🔍 FAILED TESTS:")
            for error in self.test_results['errors']:
                print(f"   • {error}")
        
        success_rate = (self.test_results['passed'] / (self.test_results['passed'] + self.test_results['failed'])) * 100 if (self.test_results['passed'] + self.test_results['failed']) > 0 else 0
        print(f"\n📊 Success Rate: {success_rate:.1f}%")
        
        return self.test_results

if __name__ == "__main__":
    tester = HabitTrackerTester()
    results = tester.run_all_tests()