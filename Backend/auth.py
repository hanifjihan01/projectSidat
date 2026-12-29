import os
import secrets
from argparse import ArgumentParser
from contextlib import contextmanager
from getpass import getpass
from hashlib import sha256
from pathlib import Path

import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

backend_dir = Path(__file__).resolve().parent
load_dotenv(backend_dir.parent / '.env.local')
load_dotenv(backend_dir.parent / '.env')
load_dotenv(backend_dir / '.env')

router = APIRouter(prefix='/auth')
origins = [origin.strip() for origin in os.getenv('APP_ORIGINS', 'http://localhost:5173').split(',') if origin.strip()]
render_url = os.getenv('RENDER_EXTERNAL_URL', '').rstrip('/')
if render_url:
    origins.append(render_url)
cookie_name = 'sidat_session'
secure_cookie = os.getenv('SESSION_COOKIE_SECURE', 'false').lower() == 'true'
session_seconds = 8 * 60 * 60
hasher = PasswordHasher()
dummy_hash = hasher.hash(secrets.token_urlsafe(32))


@contextmanager
def database():
    dsn = os.getenv('DATABASE_URL')
    if not dsn:
        raise HTTPException(503, 'Koneksi PostgreSQL belum dikonfigurasi.')
    try:
        with psycopg.connect(dsn, connect_timeout=5) as connection:
            yield connection
    except psycopg.Error as exc:
        raise HTTPException(503, 'Database login belum siap atau tidak dapat dihubungi.') from exc


class LoginInput(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=256)


def check_origin(request: Request):
    origin = request.headers.get('origin')
    if request.method == 'POST' and origin is not None and origin not in origins:
        raise HTTPException(403, 'Asal permintaan tidak diizinkan.')


def session_key(token: str):
    return sha256(token.encode()).digest()


def require_session(request: Request):
    check_origin(request)
    token = request.cookies.get(cookie_name)
    if token and len(token) == 43:
        with database() as connection:
            user = connection.execute(
                '''SELECT users.username FROM sidat_auth_sessions sessions
                   JOIN sidat_auth_users users ON users.id = sessions.user_id
                   WHERE sessions.token_hash = %s AND sessions.expires_at > now()''',
                (session_key(token),),
            ).fetchone()
        if user:
            return {'username': user[0]}
    raise HTTPException(401, 'Silakan masuk terlebih dahulu.')


@router.post('/login', dependencies=[Depends(check_origin)])
def login(credentials: LoginInput, request: Request, response: Response):
    username = credentials.username.strip().lower()
    with database() as connection:
        user = connection.execute(
            'SELECT id, password_hash FROM sidat_auth_users WHERE username = %s', (username,),
        ).fetchone()
        try:
            hasher.verify(user[1] if user else dummy_hash, credentials.password)
        except (VerificationError, InvalidHashError):
            raise HTTPException(401, 'Nama pengguna atau kata sandi salah.') from None
        if not user:
            raise HTTPException(401, 'Nama pengguna atau kata sandi salah.')
        token = secrets.token_urlsafe(32)
        connection.execute('SELECT id FROM sidat_auth_users WHERE id = %s FOR UPDATE', (user[0],))
        old_token = request.cookies.get(cookie_name)
        if old_token:
            connection.execute('DELETE FROM sidat_auth_sessions WHERE token_hash = %s', (session_key(old_token),))
        connection.execute('DELETE FROM sidat_auth_sessions WHERE user_id = %s OR expires_at <= now()', (user[0],))
        connection.execute(
            '''INSERT INTO sidat_auth_sessions (token_hash, user_id, expires_at)
               VALUES (%s, %s, now() + %s * interval '1 second')''',
            (session_key(token), user[0], session_seconds),
        )
    response.set_cookie(cookie_name, token, max_age=session_seconds, httponly=True, secure=secure_cookie, samesite='strict')
    response.headers['Cache-Control'] = 'no-store'
    return {'username': username}


@router.get('/session')
def session(response: Response, user=Depends(require_session)):
    response.headers['Cache-Control'] = 'no-store'
    return user


@router.post('/logout', dependencies=[Depends(check_origin)])
def logout(request: Request, response: Response):
    token = request.cookies.get(cookie_name)
    if token and len(token) == 43:
        with database() as connection:
            connection.execute('DELETE FROM sidat_auth_sessions WHERE token_hash = %s', (session_key(token),))
    response.delete_cookie(cookie_name, httponly=True, secure=secure_cookie, samesite='strict')
    response.headers['Cache-Control'] = 'no-store'
    return {'ok': True}


def create_user():
    parser = ArgumentParser(description='Buat akun login SidatVision.')
    parser.add_argument('username')
    username = parser.parse_args().username.strip().lower()
    if not 1 <= len(username) <= 80:
        parser.error('Nama pengguna harus berisi 1–80 karakter.')
    password = getpass('Kata sandi (minimal 12 karakter): ')
    if not 12 <= len(password) <= 256 or password != getpass('Ulangi kata sandi: '):
        parser.error('Kata sandi terlalu pendek, terlalu panjang, atau tidak cocok.')
    try:
        with database() as connection:
            connection.execute('''CREATE TABLE IF NOT EXISTS sidat_auth_users (
                id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                username text NOT NULL UNIQUE,
                password_hash text NOT NULL
            )''')
            connection.execute('''CREATE TABLE IF NOT EXISTS sidat_auth_sessions (
                token_hash bytea PRIMARY KEY,
                user_id bigint NOT NULL REFERENCES sidat_auth_users(id) ON DELETE CASCADE,
                expires_at timestamptz NOT NULL
            )''')
            created = connection.execute(
                '''INSERT INTO sidat_auth_users (username, password_hash) VALUES (%s, %s)
                   ON CONFLICT (username) DO NOTHING RETURNING id''', (username, hasher.hash(password)),
            ).fetchone()
    except HTTPException as exc:
        parser.exit(1, f'{exc.detail}\n')
    if not created:
        parser.exit(1, 'Nama pengguna sudah terdaftar. Akun lama tetap aktif.\n')
    print(f'Akun {username} berhasil dibuat.')


if __name__ == '__main__':
    create_user()
