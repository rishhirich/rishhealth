from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import ai, auth, hospital, operations
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.services.seed import seed_database, seed_phase2_data, seed_phase3_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create database tables and seed demo data on startup."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        seed_phase2_data(db)
        seed_phase3_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="AI-Powered Hospital Intelligence & Automation Platform for India (MVP Phase 1)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://rishhealth.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(hospital.router, prefix="/api/v1")
app.include_router(ai.router, prefix="/api/v1")
app.include_router(operations.router, prefix="/api/v1")


@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "ok", "service": settings.APP_NAME, "environment": settings.ENVIRONMENT}
