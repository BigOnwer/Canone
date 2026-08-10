# 🔐 Setup de Autenticação — Canonê

## Stack utilizada
- **NextAuth v5 (beta)** — autenticação
- **Prisma ORM** — queries type-safe
- **PostgreSQL** — banco de dados
- **bcryptjs** — hash de senhas
- **Zod** — validação de formulários

---

## 1. Configurar o banco de dados

```bash
# Crie o banco PostgreSQL
createdb arquiflow

# Ou via psql
psql -c "CREATE DATABASE arquiflow;"
```

## 2. Configurar variáveis de ambiente

Copie `.env.example` para `.env` e preencha:

```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://usuario:senha@localhost:5432/arquiflow"
NEXTAUTH_SECRET="gere-com-openssl-rand-base64-32"
NEXTAUTH_URL="http://localhost:3000"
AUTH_SECRET="mesmo-valor-do-nextauth-secret"
```

Gerar o secret:
```bash
openssl rand -base64 32
```

## 3. Rodar as migrações

```bash
npx prisma migrate dev --name init
```

Ou se preferir aplicar o SQL manualmente:
```bash
psql -d arquiflow -f prisma/migrations/001_init/migration.sql
```

## 4. Gerar o Prisma Client

```bash
npx prisma generate
```

## 5. Seed — criar usuário demo

```bash
npx prisma db seed
```

Isso cria:
- **Login:** `admin@arqflow.com`
- **Senha:** `123456`

## 6. Rodar o projeto

```bash
npm run dev
```

Acesse `http://localhost:3000` — você será redirecionado para `/login`.

---

## Fluxo de autenticação

```
/ (root)
  ├── session ativa  → /dashboard
  └── sem session    → /login

/login
  ├── Credentials (email + senha)
  └── Google OAuth (opcional — descomentar em auth.ts)

/cadastro
  ├── Step 1: Nome, email, senha
  └── Step 2: Nome do estúdio (opcional)

/dashboard (protegido pelo middleware)
  └── App completo com sidebar + signOut
```

## Habilitar Google OAuth (opcional)

1. Crie credenciais em https://console.cloud.google.com
2. Adicione ao `.env`:
   ```
   GOOGLE_CLIENT_ID="..."
   GOOGLE_CLIENT_SECRET="..."
   ```
3. Descomente o provider `Google` em `auth.ts`
4. Adicione callback URL: `http://localhost:3000/api/auth/callback/google`

## Estrutura de arquivos

```
auth.ts                          ← Config central NextAuth v5
middleware.ts                    ← Proteção de rotas
app/
  (auth)/
    layout.tsx                   ← Layout das páginas de auth
    login/page.tsx               ← Página de login
    cadastro/page.tsx            ← Página de cadastro (2 steps)
  api/auth/
    [...nextauth]/route.ts       ← Handler NextAuth
    register/route.ts            ← API de cadastro
  dashboard/
    page.tsx                     ← Server component (lê session)
    DashboardClient.tsx          ← Client component (app principal)
  lib/
    prisma.ts                    ← Singleton Prisma Client
prisma/
  schema.prisma                  ← Models: User, Studio, Project...
  seed.ts                        ← Dados iniciais
  migrations/001_init/           ← SQL de migração
```
