from fastapi import FastAPI, APIRouter, HTTPException, Header, Response, Cookie, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Secret
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ========== MODELS ==========

class User(BaseModel):
    user_id: str
    email: str
    name: str
    bio: Optional[str] = None
    profile_image: Optional[str] = None  # base64
    score: int = 0
    badge_level: int = 0  # 0=Bois, 1=Bronze, 2=Argent, 3=Or, 4=Platine, 5=Émeraude, 6=Rubis, 7=Saphir, 8=Diamant
    google_id: Optional[str] = None
    is_subscribed: bool = False
    created_at: datetime

class UserRegister(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    profile_image: Optional[str] = None

class Habit(BaseModel):
    habit_id: str
    user_id: str
    name: str
    created_at: datetime

class HabitCreate(BaseModel):
    name: str

class HabitCompletion(BaseModel):
    completion_id: str
    habit_id: str
    user_id: str
    date: str  # YYYY-MM-DD
    completed: bool

class Follow(BaseModel):
    follow_id: str
    follower_id: str
    following_id: str
    created_at: datetime

class Notification(BaseModel):
    notification_id: str
    user_id: str  # User who receives the notification
    type: str  # "new_follower", etc.
    from_user_id: str  # User who triggered the notification
    from_user_name: str
    from_user_image: Optional[str] = None
    message: str
    read: bool = False
    created_at: datetime

class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

class PublicProfile(BaseModel):
    user_id: str
    name: str
    bio: Optional[str] = None
    profile_image: Optional[str] = None
    score: int
    is_subscribed: bool = False
    is_following: bool = False
    followers_count: int = 0
    following_count: int = 0

# ========== AUTH HELPERS ==========

async def get_current_user_from_token(authorization: Optional[str] = Header(None)) -> Optional[User]:
    """Get user from Authorization header (Bearer token)"""
    if not authorization:
        return None
    
    try:
        token = authorization.replace('Bearer ', '')
        
        # First check if it's a session_token
        session = await db.user_sessions.find_one(
            {"session_token": token},
            {"_id": 0}
        )
        
        if session:
            # Validate session expiry
            expires_at = session["expires_at"]
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            
            if expires_at > datetime.now(timezone.utc):
                user_doc = await db.users.find_one(
                    {"user_id": session["user_id"]},
                    {"_id": 0}
                )
                if user_doc:
                    return User(**user_doc)
        
        # If not session token, try JWT
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            user_id = payload.get("user_id")
            if user_id:
                user_doc = await db.users.find_one(
                    {"user_id": user_id},
                    {"_id": 0}
                )
                if user_doc:
                    return User(**user_doc)
        except jwt.InvalidTokenError:
            pass
    except Exception as e:
        logging.error(f"Error getting user from token: {e}")
    
    return None

async def require_auth(authorization: Optional[str] = Header(None)) -> User:
    """Require authentication, raise 401 if not authenticated"""
    user = await get_current_user_from_token(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ========== AUTH ENDPOINTS ==========

@api_router.post("/auth/register")
async def register(user_data: UserRegister):
    """Register new user with email/password"""
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    password_hash = bcrypt.hashpw(user_data.password.encode('utf-8'), bcrypt.gensalt())
    
    # Create user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user = {
        "user_id": user_id,
        "email": user_data.email,
        "password_hash": password_hash.decode('utf-8'),
        "name": user_data.name,
        "bio": None,
        "profile_image": None,
        "score": 0,
        "badge_level": 0,  # Start at Bois
        "google_id": None,
        "is_subscribed": False,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.users.insert_one(user)
    
    # Create JWT token
    token = jwt.encode(
        {"user_id": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=30)},
        JWT_SECRET,
        algorithm="HS256"
    )
    
    return {"token": token, "user": User(**user)}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    """Login with email/password"""
    user_doc = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check password
    if not user_doc.get('password_hash'):
        raise HTTPException(status_code=401, detail="Please login with Google")
    
    if not bcrypt.checkpw(credentials.password.encode('utf-8'), user_doc['password_hash'].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Create JWT token
    token = jwt.encode(
        {"user_id": user_doc["user_id"], "exp": datetime.now(timezone.utc) + timedelta(days=30)},
        JWT_SECRET,
        algorithm="HS256"
    )
    
    return {"token": token, "user": User(**user_doc)}

@api_router.get("/auth/session-data")
async def get_session_data(x_session_id: str = Header(...)):
    """Exchange session_id for user data and session_token (Google OAuth)"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": x_session_id}
            )
            response.raise_for_status()
            user_data = response.json()
        
        # Check if user exists
        existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
        
        if existing_user:
            user_id = existing_user["user_id"]
        else:
            # Create new user
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            new_user = {
                "user_id": user_id,
                "email": user_data["email"],
                "name": user_data["name"],
                "bio": None,
                "profile_image": user_data.get("picture"),
                "score": 0,
                "google_id": user_data["id"],
                "is_subscribed": False,
                "created_at": datetime.now(timezone.utc)
            }
            await db.users.insert_one(new_user)
        
        # Create session
        session_token = user_data["session_token"]
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
            "created_at": datetime.now(timezone.utc)
        })
        
        return SessionDataResponse(**user_data)
    
    except httpx.HTTPError as e:
        raise HTTPException(status_code=400, detail=f"Failed to get session data: {str(e)}")

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(require_auth)):
    """Get current user"""
    return current_user

@api_router.post("/auth/logout")
async def logout(current_user: User = Depends(require_auth), authorization: str = Header(...)):
    """Logout user"""
    token = authorization.replace('Bearer ', '')
    await db.user_sessions.delete_many({"session_token": token})
    return {"message": "Logged out successfully"}

# ========== USER ENDPOINTS ==========

@api_router.put("/users/me")
async def update_profile(user_update: UserUpdate, current_user: User = Depends(require_auth)):
    """Update user profile"""
    update_data = {}
    if user_update.name is not None:
        update_data["name"] = user_update.name
    if user_update.bio is not None:
        update_data["bio"] = user_update.bio[:300]  # Max 300 chars
    if user_update.profile_image is not None:
        update_data["profile_image"] = user_update.profile_image
    
    if update_data:
        await db.users.update_one(
            {"user_id": current_user.user_id},
            {"$set": update_data}
        )
    
    updated_user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    return User(**updated_user)

@api_router.get("/users/search")
async def search_users(q: str, current_user: User = Depends(require_auth)):
    """Search users by name - Optimized with batch queries"""
    users = await db.users.find(
        {"name": {"$regex": q, "$options": "i"}},
        {"_id": 0, "password_hash": 0, "google_id": 0}
    ).limit(20).to_list(20)
    
    # Filter out current user and get user IDs
    user_ids = [u["user_id"] for u in users if u["user_id"] != current_user.user_id]
    
    if not user_ids:
        return []
    
    # Batch query: Get all follow relationships in one query
    follow_data = await db.follows.find({
        "$or": [
            {"follower_id": current_user.user_id, "following_id": {"$in": user_ids}},
            {"following_id": {"$in": user_ids}},
            {"follower_id": {"$in": user_ids}}
        ]
    }, {"_id": 0}).to_list(1000)
    
    # Process follow data in memory
    following_set = set()  # Users that current_user follows
    followers_count = {}   # Count of followers for each user
    following_count = {}   # Count of following for each user
    
    for f in follow_data:
        if f["follower_id"] == current_user.user_id and f["following_id"] in user_ids:
            following_set.add(f["following_id"])
        if f["following_id"] in user_ids:
            followers_count[f["following_id"]] = followers_count.get(f["following_id"], 0) + 1
        if f["follower_id"] in user_ids:
            following_count[f["follower_id"]] = following_count.get(f["follower_id"], 0) + 1
    
    # Build result
    result = []
    for user_doc in users:
        if user_doc["user_id"] == current_user.user_id:
            continue
        
        result.append({
            "user_id": user_doc["user_id"],
            "name": user_doc["name"],
            "bio": user_doc.get("bio"),
            "profile_image": user_doc.get("profile_image"),
            "score": user_doc.get("score", 0),
            "badge_level": user_doc.get("badge_level", 0),
            "is_subscribed": user_doc.get("is_subscribed", False),
            "is_following": user_doc["user_id"] in following_set,
            "followers_count": followers_count.get(user_doc["user_id"], 0),
            "following_count": following_count.get(user_doc["user_id"], 0)
        })
    
    return result

@api_router.get("/users/{user_id}")
async def get_user_profile(user_id: str, current_user: User = Depends(require_auth)):
    """Get public user profile"""
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    is_following = await db.follows.find_one({
        "follower_id": current_user.user_id,
        "following_id": user_id
    }) is not None
    
    followers_count = await db.follows.count_documents({"following_id": user_id})
    following_count = await db.follows.count_documents({"follower_id": user_id})
    
    return PublicProfile(
        user_id=user_doc["user_id"],
        name=user_doc["name"],
        bio=user_doc.get("bio"),
        profile_image=user_doc.get("profile_image"),
        score=user_doc["score"],
        is_subscribed=user_doc.get("is_subscribed", False),
        is_following=is_following,
        followers_count=followers_count,
        following_count=following_count
    )

# ========== FOLLOW ENDPOINTS ==========

@api_router.post("/follow/{user_id}")
async def follow_user(user_id: str, current_user: User = Depends(require_auth)):
    """Follow a user"""
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")
    
    # Check if already following
    existing = await db.follows.find_one({
        "follower_id": current_user.user_id,
        "following_id": user_id
    })
    if existing:
        raise HTTPException(status_code=400, detail="Already following")
    
    # Create follow
    follow_id = f"follow_{uuid.uuid4().hex[:12]}"
    await db.follows.insert_one({
        "follow_id": follow_id,
        "follower_id": current_user.user_id,
        "following_id": user_id,
        "created_at": datetime.now(timezone.utc)
    })
    
    # Create notification for the followed user
    notification_id = f"notif_{uuid.uuid4().hex[:12]}"
    await db.notifications.insert_one({
        "notification_id": notification_id,
        "user_id": user_id,  # The person being followed receives the notification
        "type": "new_follower",
        "from_user_id": current_user.user_id,
        "from_user_name": current_user.name,
        "from_user_image": current_user.profile_image,
        "message": f"{current_user.name} s'est abonné(e) à toi !",
        "read": False,
        "created_at": datetime.now(timezone.utc)
    })
    
    return {"message": "Followed successfully"}

@api_router.delete("/follow/{user_id}")
async def unfollow_user(user_id: str, current_user: User = Depends(require_auth)):
    """Unfollow a user"""
    result = await db.follows.delete_one({
        "follower_id": current_user.user_id,
        "following_id": user_id
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not following")
    
    return {"message": "Unfollowed successfully"}

# ========== NOTIFICATION ENDPOINTS ==========

@api_router.get("/notifications")
async def get_notifications(current_user: User = Depends(require_auth)):
    """Get all notifications for the current user"""
    notifications = await db.notifications.find(
        {"user_id": current_user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return notifications

@api_router.get("/notifications/unread-count")
async def get_unread_count(current_user: User = Depends(require_auth)):
    """Get count of unread notifications"""
    count = await db.notifications.count_documents({
        "user_id": current_user.user_id,
        "read": False
    })
    return {"count": count}

@api_router.post("/notifications/mark-read")
async def mark_notifications_read(current_user: User = Depends(require_auth)):
    """Mark all notifications as read"""
    await db.notifications.update_many(
        {"user_id": current_user.user_id, "read": False},
        {"$set": {"read": True}}
    )
    return {"message": "Notifications marked as read"}

@api_router.post("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, current_user: User = Depends(require_auth)):
    """Mark a single notification as read"""
    result = await db.notifications.update_one(
        {"notification_id": notification_id, "user_id": current_user.user_id},
        {"$set": {"read": True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": "Notification marked as read"}

@api_router.delete("/notifications/{notification_id}")
async def delete_notification(notification_id: str, current_user: User = Depends(require_auth)):
    """Delete a notification"""
    result = await db.notifications.delete_one({
        "notification_id": notification_id,
        "user_id": current_user.user_id
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": "Notification deleted"}

# ========== SUBSCRIPTION ENDPOINTS ==========

@api_router.post("/subscription/activate")
async def activate_subscription(current_user: User = Depends(require_auth)):
    """Activate subscription (simulation for MVP - in production, integrate with Stripe)"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"is_subscribed": True}}
    )
    
    updated_user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    return {"message": "Abonnement activé avec succès!", "user": User(**updated_user)}

@api_router.post("/subscription/cancel")
async def cancel_subscription(current_user: User = Depends(require_auth)):
    """Cancel subscription"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"is_subscribed": False}}
    )
    
    updated_user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    return {"message": "Abonnement annulé", "user": User(**updated_user)}

@api_router.get("/subscription/status")
async def get_subscription_status(current_user: User = Depends(require_auth)):
    """Get subscription status and limits"""
    habits_count = await db.habits.count_documents({"user_id": current_user.user_id})
    max_habits = 30 if current_user.is_subscribed else 10
    
    return {
        "is_subscribed": current_user.is_subscribed,
        "habits_count": habits_count,
        "max_habits": max_habits,
        "remaining_habits": max(0, max_habits - habits_count)
    }

# ========== ACCOUNT DELETION ==========

@api_router.delete("/users/me")
async def delete_account(current_user: User = Depends(require_auth)):
    """Delete user account and all associated data"""
    try:
        # Delete all user data
        await db.users.delete_one({"user_id": current_user.user_id})
        await db.habits.delete_many({"user_id": current_user.user_id})
        await db.habit_completions.delete_many({"user_id": current_user.user_id})
        await db.daily_scores.delete_many({"user_id": current_user.user_id})
        await db.follows.delete_many({"$or": [
            {"follower_id": current_user.user_id},
            {"following_id": current_user.user_id}
        ]})
        await db.user_sessions.delete_many({"user_id": current_user.user_id})
        
        return {"message": "Compte supprimé avec succès"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors de la suppression: {str(e)}")


@api_router.get("/followers")
async def get_followers(current_user: User = Depends(require_auth)):
    """Get list of followers"""
    follows = await db.follows.find(
        {"following_id": current_user.user_id}, 
        {"_id": 0, "follower_id": 1}
    ).to_list(1000)
    follower_ids = [f["follower_id"] for f in follows]
    
    if not follower_ids:
        return []
    
    users = await db.users.find(
        {"user_id": {"$in": follower_ids}}, 
        {"_id": 0, "password_hash": 0, "google_id": 0}
    ).to_list(1000)
    return [User(**u) for u in users]

@api_router.get("/following")
async def get_following(current_user: User = Depends(require_auth)):
    """Get list of users being followed"""
    follows = await db.follows.find(
        {"follower_id": current_user.user_id}, 
        {"_id": 0, "following_id": 1}
    ).to_list(1000)
    following_ids = [f["following_id"] for f in follows]
    
    if not following_ids:
        return []
    
    users = await db.users.find(
        {"user_id": {"$in": following_ids}}, 
        {"_id": 0, "password_hash": 0, "google_id": 0}
    ).to_list(1000)
    return [User(**u) for u in users]

# ========== HABIT ENDPOINTS ==========

@api_router.post("/habits")
async def create_habit(habit_data: HabitCreate, current_user: User = Depends(require_auth)):
    """Create a new habit - No limit, all free!"""
    habit_id = f"habit_{uuid.uuid4().hex[:12]}"
    habit = {
        "habit_id": habit_id,
        "user_id": current_user.user_id,
        "name": habit_data.name,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.habits.insert_one(habit)
    return Habit(**habit)

@api_router.get("/habits")
async def get_habits(current_user: User = Depends(require_auth)):
    """Get all habits for current user"""
    habits = await db.habits.find({"user_id": current_user.user_id}, {"_id": 0}).to_list(1000)
    return [Habit(**h) for h in habits]

@api_router.put("/habits/{habit_id}")
async def update_habit(habit_id: str, habit_data: HabitCreate, current_user: User = Depends(require_auth)):
    """Update a habit"""
    result = await db.habits.update_one(
        {"habit_id": habit_id, "user_id": current_user.user_id},
        {"$set": {"name": habit_data.name}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    habit = await db.habits.find_one({"habit_id": habit_id}, {"_id": 0})
    return Habit(**habit)

@api_router.delete("/habits/{habit_id}")
async def delete_habit(habit_id: str, current_user: User = Depends(require_auth)):
    """Delete a habit"""
    result = await db.habits.delete_one({"habit_id": habit_id, "user_id": current_user.user_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    # Also delete all completions for this habit
    await db.habit_completions.delete_many({"habit_id": habit_id})
    
    return {"message": "Habit deleted successfully"}

@api_router.post("/habits/{habit_id}/complete")
async def toggle_habit_completion(habit_id: str, date: str, current_user: User = Depends(require_auth)):
    """Toggle habit completion for a specific date (YYYY-MM-DD)"""
    # Verify habit belongs to user
    habit = await db.habits.find_one({"habit_id": habit_id, "user_id": current_user.user_id}, {"_id": 0})
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    # Check if completion exists
    existing = await db.habit_completions.find_one({
        "habit_id": habit_id,
        "user_id": current_user.user_id,
        "date": date
    }, {"_id": 0})
    
    if existing:
        # Toggle completion
        new_status = not existing["completed"]
        await db.habit_completions.update_one(
            {"habit_id": habit_id, "user_id": current_user.user_id, "date": date},
            {"$set": {"completed": new_status}}
        )
        
        # Recalculate score for that date
        await update_user_score(current_user.user_id, date)
        
        return {"completed": new_status}
    else:
        # Create new completion
        completion_id = f"comp_{uuid.uuid4().hex[:12]}"
        completion = {
            "completion_id": completion_id,
            "habit_id": habit_id,
            "user_id": current_user.user_id,
            "date": date,
            "completed": True
        }
        await db.habit_completions.insert_one(completion)
        
        # Recalculate score for that date
        await update_user_score(current_user.user_id, date)
        
        return {"completed": True}

@api_router.get("/habits/completions/{date}")
async def get_completions_for_date(date: str, current_user: User = Depends(require_auth)):
    """Get all habit completions for a specific date"""
    completions = await db.habit_completions.find({
        "user_id": current_user.user_id,
        "date": date
    }, {"_id": 0}).to_list(1000)
    
    return completions

@api_router.get("/stats/today")
async def get_today_stats(current_user: User = Depends(require_auth)):
    """Get today's stats"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Get all habits
    habits = await db.habits.find({"user_id": current_user.user_id}, {"_id": 0}).to_list(1000)
    total_habits = len(habits)
    
    if total_habits == 0:
        return {
            "date": today,
            "total_habits": 0,
            "completed_habits": 0,
            "percentage": 0
        }
    
    # Get completions for today
    completions = await db.habit_completions.find({
        "user_id": current_user.user_id,
        "date": today,
        "completed": True
    }, {"_id": 0}).to_list(1000)
    
    completed_habits = len(completions)
    percentage = (completed_habits / total_habits) * 100 if total_habits > 0 else 0
    
    return {
        "date": today,
        "total_habits": total_habits,
        "completed_habits": completed_habits,
        "percentage": round(percentage, 1)
    }


@api_router.get("/stats/week")
async def get_week_stats(current_user: User = Depends(require_auth)):
    """Get weekly stats for the last 7 days"""
    from datetime import timedelta
    
    # Get all habits
    habits = await db.habits.find({"user_id": current_user.user_id}, {"_id": 0}).to_list(1000)
    total_habits = len(habits)
    
    if total_habits == 0:
        return {
            "total_habits": 0,
            "daily_stats": [],
            "week_average": 0,
            "perfect_days": 0
        }
    
    # Get stats for last 7 days
    daily_stats = []
    perfect_days = 0
    total_percentage = 0
    
    for i in range(6, -1, -1):  # From 6 days ago to today
        date = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        
        # Get completions for this date
        completions = await db.habit_completions.find({
            "user_id": current_user.user_id,
            "date": date,
            "completed": True
        }, {"_id": 0}).to_list(1000)
        
        completed_count = len(completions)
        percentage = (completed_count / total_habits) * 100 if total_habits > 0 else 0
        
        if percentage == 100:
            perfect_days += 1
        
        total_percentage += percentage
        
        daily_stats.append({
            "date": date,
            "completed": completed_count,
            "total": total_habits,
            "percentage": round(percentage, 1)
        })
    
    week_average = total_percentage / 7 if len(daily_stats) > 0 else 0
    
    return {
        "total_habits": total_habits,
        "daily_stats": daily_stats,
        "week_average": round(week_average, 1),
        "perfect_days": perfect_days
    }


@api_router.get("/stats/month")
async def get_month_stats(current_user: User = Depends(require_auth)):
    """Get monthly stats for the last 30 days - Free for everyone!"""
    from datetime import timedelta
    
    # Get all habits
    habits = await db.habits.find({"user_id": current_user.user_id}, {"_id": 0}).to_list(1000)
    total_habits = len(habits)
    
    if total_habits == 0:
        return {
            "total_habits": 0,
            "daily_stats": [],
            "month_average": 0,
            "perfect_days": 0,
            "best_week": 0,
            "current_streak": 0
        }
    
    # Get stats for last 30 days
    daily_stats = []
    perfect_days = 0
    total_percentage = 0
    current_streak = 0
    best_streak = 0
    temp_streak = 0
    
    for i in range(29, -1, -1):  # From 29 days ago to today
        date = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        
        # Get completions for this date
        completions = await db.habit_completions.find({
            "user_id": current_user.user_id,
            "date": date,
            "completed": True
        }, {"_id": 0}).to_list(1000)
        
        completed_count = len(completions)
        percentage = (completed_count / total_habits) * 100 if total_habits > 0 else 0
        
        if percentage == 100:
            perfect_days += 1
            temp_streak += 1
            if i == 0:  # Today
                current_streak = temp_streak
        else:
            if temp_streak > best_streak:
                best_streak = temp_streak
            temp_streak = 0
        
        total_percentage += percentage
        
        daily_stats.append({
            "date": date,
            "completed": completed_count,
            "total": total_habits,
            "percentage": round(percentage, 1)
        })
    
    # Final check for best streak
    if temp_streak > best_streak:
        best_streak = temp_streak
    
    month_average = total_percentage / 30 if len(daily_stats) > 0 else 0
    
    # Calculate best week (7 consecutive days)
    best_week_avg = 0
    for i in range(len(daily_stats) - 6):
        week_avg = sum(day["percentage"] for day in daily_stats[i:i+7]) / 7
        if week_avg > best_week_avg:
            best_week_avg = week_avg
    
    return {
        "total_habits": total_habits,
        "daily_stats": daily_stats,
        "month_average": round(month_average, 1),
        "perfect_days": perfect_days,
        "best_week": round(best_week_avg, 1),
        "best_streak": best_streak,
        "current_streak": current_streak
    }


async def update_user_score(user_id: str, date: str):
    """Update user score and badge based on habit completions. +1 point and badge upgrade if ALL habits completed for the day"""
    # Get all habits for user
    habits = await db.habits.find({"user_id": user_id}, {"_id": 0}).to_list(1000)
    total_habits = len(habits)
    
    if total_habits == 0:
        return
    
    # Get completions for this date
    completions = await db.habit_completions.find({
        "user_id": user_id,
        "date": date,
        "completed": True
    }, {"_id": 0}).to_list(1000)
    
    completed_count = len(completions)
    
    # Check if this date already counted towards score
    already_scored = await db.daily_scores.find_one({
        "user_id": user_id,
        "date": date
    })
    
    all_completed = completed_count == total_habits
    
    if all_completed and not already_scored:
        # Add 1 point and upgrade badge (max level 8 = Diamant)
        user = await db.users.find_one({"user_id": user_id})
        current_badge = user.get("badge_level", 0) if user else 0
        new_badge = min(current_badge + 1, 8)  # Max level is 8 (Diamant)
        
        await db.users.update_one(
            {"user_id": user_id},
            {
                "$inc": {"score": 1},
                "$set": {"badge_level": new_badge}
            }
        )
        # Mark this date as scored
        await db.daily_scores.insert_one({
            "user_id": user_id,
            "date": date,
            "scored": True,
            "created_at": datetime.now(timezone.utc)
        })
    elif not all_completed and already_scored:
        # Remove 1 point and downgrade badge (min level 0 = Bois)
        user = await db.users.find_one({"user_id": user_id})
        current_badge = user.get("badge_level", 0) if user else 0
        new_badge = max(current_badge - 1, 0)  # Min level is 0 (Bois)
        
        await db.users.update_one(
            {"user_id": user_id},
            {
                "$inc": {"score": -1},
                "$set": {"badge_level": new_badge}
            }
        )
        # Remove score record
        await db.daily_scores.delete_one({
            "user_id": user_id,
            "date": date
        })

# ========== LEADERBOARD ENDPOINT ==========

# Badge names for reference
BADGE_NAMES = ["Bois", "Bronze", "Argent", "Or", "Platine", "Émeraude", "Rubis", "Saphir", "Diamant"]

@api_router.get("/leaderboard")
async def get_leaderboard(current_user: User = Depends(require_auth)):
    """Get leaderboard sorted by badge level and score"""
    users = await db.users.find(
        {},
        {"_id": 0, "password_hash": 0, "google_id": 0}
    ).sort([("badge_level", -1), ("score", -1)]).to_list(100)
    
    # Add rank to each user
    leaderboard = []
    for i, user in enumerate(users):
        user["rank"] = i + 1
        user["badge_name"] = BADGE_NAMES[user.get("badge_level", 0)]
        leaderboard.append(user)
    
    return leaderboard

@api_router.get("/badge-info")
async def get_badge_info(current_user: User = Depends(require_auth)):
    """Get badge information for current user"""
    badge_level = current_user.badge_level if hasattr(current_user, 'badge_level') else 0
    return {
        "badge_level": badge_level,
        "badge_name": BADGE_NAMES[badge_level],
        "next_badge": BADGE_NAMES[badge_level + 1] if badge_level < 8 else None,
        "is_max_level": badge_level >= 8
    }

# ========== ROOT ENDPOINT ==========

@api_router.get("/")
async def root():
    return {"message": "Tracka AI API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
