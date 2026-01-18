#!/usr/bin/env python3
"""
Additional test to verify the scoring system works correctly
Tests the +1 point when ALL habits are completed for a day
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

print(f"Testing scoring system at: {API_BASE}")

def test_scoring_system():
    """Test the scoring system thoroughly"""
    session = requests.Session()
    
    # Register a new user
    user_email = f"scoretest_{uuid.uuid4().hex[:8]}@example.com"
    user_data = {
        "email": user_email,
        "password": "TestPass123!",
        "name": "Score Test User"
    }
    
    print("1. Registering test user...")
    response = session.post(f"{API_BASE}/auth/register", json=user_data)
    if response.status_code != 200:
        print(f"❌ Registration failed: {response.status_code}")
        return False
    
    data = response.json()
    token = data['token']
    user = data['user']
    initial_score = user['score']
    
    print(f"✅ User registered with initial score: {initial_score}")
    
    headers = {"Authorization": f"Bearer {token}"}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Create 3 habits
    habits = []
    habit_names = ["Morning Workout", "Healthy Breakfast", "Evening Reading"]
    
    print("2. Creating habits...")
    for name in habit_names:
        response = session.post(f"{API_BASE}/habits", json={"name": name}, headers=headers)
        if response.status_code == 200:
            habits.append(response.json())
            print(f"✅ Created habit: {name}")
        else:
            print(f"❌ Failed to create habit: {name}")
            return False
    
    # Get current user score
    response = session.get(f"{API_BASE}/auth/me", headers=headers)
    if response.status_code == 200:
        current_score = response.json()['score']
        print(f"3. Current score before completions: {current_score}")
    else:
        print("❌ Failed to get current user")
        return False
    
    # Complete only 2 out of 3 habits (should NOT get +1 point)
    print("4. Completing 2 out of 3 habits (should NOT get +1 point)...")
    for i in range(2):  # Only complete first 2 habits
        habit = habits[i]
        response = session.post(f"{API_BASE}/habits/{habit['habit_id']}/complete?date={today}", headers=headers)
        if response.status_code == 200:
            print(f"✅ Completed habit: {habit['name']}")
        else:
            print(f"❌ Failed to complete habit: {habit['name']}")
            return False
    
    # Check score (should still be the same)
    response = session.get(f"{API_BASE}/auth/me", headers=headers)
    if response.status_code == 200:
        score_after_partial = response.json()['score']
        print(f"5. Score after partial completion: {score_after_partial}")
        if score_after_partial == current_score:
            print("✅ Score correctly unchanged (not all habits completed)")
        else:
            print(f"❌ Score changed unexpectedly: {current_score} -> {score_after_partial}")
            return False
    
    # Complete the last habit (should get +1 point)
    print("6. Completing the last habit (should get +1 point)...")
    last_habit = habits[2]
    response = session.post(f"{API_BASE}/habits/{last_habit['habit_id']}/complete?date={today}", headers=headers)
    if response.status_code == 200:
        print(f"✅ Completed final habit: {last_habit['name']}")
    else:
        print(f"❌ Failed to complete final habit: {last_habit['name']}")
        return False
    
    # Check score (should be +1)
    response = session.get(f"{API_BASE}/auth/me", headers=headers)
    if response.status_code == 200:
        final_score = response.json()['score']
        print(f"7. Final score after all completions: {final_score}")
        expected_score = current_score + 1
        if final_score == expected_score:
            print("✅ Score correctly increased by +1 (all habits completed)")
        else:
            print(f"❌ Score incorrect: expected {expected_score}, got {final_score}")
            return False
    
    # Test uncompleting a habit (should lose the point)
    print("8. Uncompleting one habit (should lose the point)...")
    response = session.post(f"{API_BASE}/habits/{last_habit['habit_id']}/complete?date={today}", headers=headers)
    if response.status_code == 200:
        completion_status = response.json()
        if completion_status.get('completed') == False:
            print(f"✅ Uncompleted habit: {last_habit['name']}")
        else:
            print(f"❌ Failed to uncomplete habit: {last_habit['name']}")
            return False
    
    # Check score (should be back to original)
    response = session.get(f"{API_BASE}/auth/me", headers=headers)
    if response.status_code == 200:
        score_after_uncomplete = response.json()['score']
        print(f"9. Score after uncompleting: {score_after_uncomplete}")
        if score_after_uncomplete == current_score:
            print("✅ Score correctly decreased by -1 (not all habits completed)")
        else:
            print(f"❌ Score incorrect after uncomplete: expected {current_score}, got {score_after_uncomplete}")
            return False
    
    # Verify today's stats
    print("10. Checking today's stats...")
    response = session.get(f"{API_BASE}/stats/today", headers=headers)
    if response.status_code == 200:
        stats = response.json()
        print(f"✅ Today's stats: {stats['completed_habits']}/{stats['total_habits']} habits ({stats['percentage']}%)")
        if stats['total_habits'] == 3 and stats['completed_habits'] == 2 and stats['percentage'] == 66.7:
            print("✅ Stats are correct")
        else:
            print(f"❌ Stats incorrect: expected 2/3 (66.7%), got {stats['completed_habits']}/{stats['total_habits']} ({stats['percentage']}%)")
            return False
    
    print("\n🎉 All scoring system tests passed!")
    return True

if __name__ == "__main__":
    success = test_scoring_system()
    if success:
        print("✅ Scoring system working correctly")
    else:
        print("❌ Scoring system has issues")