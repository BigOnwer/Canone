-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'ARQUITETO', 'DESIGNER', 'ESTAGIARIO', 'CLIENTE');
CREATE TYPE "ProjectStatus" AS ENUM ('BRIEFING', 'CONCEITO', 'ANTEPROJETO', 'EXECUTIVO', 'OBRA', 'ENTREGUE', 'PAUSADO', 'CANCELADO');
CREATE TYPE "StageStatus" AS ENUM ('PENDENTE', 'EM_ANDAMENTO', 'APROVACAO', 'APROVADO', 'REPROVADO');
CREATE TYPE "QuoteStatus" AS ENUM ('AGUARDANDO', 'RECEBIDA', 'APROVADA', 'REJEITADA');

CREATE TABLE "Account" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" TEXT NOT NULL, "provider" TEXT NOT NULL, "providerAccountId" TEXT NOT NULL, "refresh_token" TEXT, "access_token" TEXT, "expires_at" INTEGER, "token_type" TEXT, "scope" TEXT, "id_token" TEXT, "session_state" TEXT, CONSTRAINT "Account_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Session" ("id" TEXT NOT NULL, "sessionToken" TEXT NOT NULL, "userId" TEXT NOT NULL, "expires" TIMESTAMP(3) NOT NULL, CONSTRAINT "Session_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VerificationToken" ("identifier" TEXT NOT NULL, "token" TEXT NOT NULL, "expires" TIMESTAMP(3) NOT NULL);
CREATE TABLE "User" ("id" TEXT NOT NULL, "name" TEXT, "email" TEXT NOT NULL, "emailVerified" TIMESTAMP(3), "image" TEXT, "password" TEXT, "role" "Role" NOT NULL DEFAULT 'ARQUITETO', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "User_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Studio" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL, "logoUrl" TEXT, "plan" TEXT NOT NULL DEFAULT 'free', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Studio_pkey" PRIMARY KEY ("id"));
CREATE TABLE "StudioMember" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "studioId" TEXT NOT NULL, "role" "Role" NOT NULL DEFAULT 'ARQUITETO', CONSTRAINT "StudioMember_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Project" ("id" TEXT NOT NULL, "studioId" TEXT NOT NULL, "name" TEXT NOT NULL, "clientName" TEXT NOT NULL, "clientEmail" TEXT, "clientPhone" TEXT, "type" TEXT NOT NULL DEFAULT 'residencial', "status" "ProjectStatus" NOT NULL DEFAULT 'BRIEFING', "progress" INTEGER NOT NULL DEFAULT 0, "budget" DOUBLE PRECISION NOT NULL DEFAULT 0, "spent" DOUBLE PRECISION NOT NULL DEFAULT 0, "area" DOUBLE PRECISION, "address" TEXT, "startDate" TIMESTAMP(3), "endDate" TIMESTAMP(3), "description" TEXT, "tags" TEXT[], "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Project_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Stage" ("id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "status" "StageStatus" NOT NULL DEFAULT 'PENDENTE', "progress" INTEGER NOT NULL DEFAULT 0, "order" INTEGER NOT NULL DEFAULT 0, "startDate" TIMESTAMP(3), "endDate" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Stage_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Deliverable" ("id" TEXT NOT NULL, "stageId" TEXT NOT NULL, "name" TEXT NOT NULL, "done" BOOLEAN NOT NULL DEFAULT false, "fileUrl" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Deliverable_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Briefing" ("id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "data" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Briefing_pkey" PRIMARY KEY ("id"));
CREATE TABLE "TimeEntry" ("id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "userId" TEXT NOT NULL, "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "hours" DOUBLE PRECISION NOT NULL, "description" TEXT NOT NULL, "billable" BOOLEAN NOT NULL DEFAULT true, "category" TEXT NOT NULL DEFAULT 'Projeto', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "TimeEntry_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Supplier" ("id" TEXT NOT NULL, "studioId" TEXT NOT NULL, "name" TEXT NOT NULL, "category" TEXT NOT NULL, "contact" TEXT, "email" TEXT, "phone" TEXT, "rating" DOUBLE PRECISION NOT NULL DEFAULT 0, "notes" TEXT, "active" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Quote" ("id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "supplierId" TEXT NOT NULL, "status" "QuoteStatus" NOT NULL DEFAULT 'AGUARDANDO', "total" DOUBLE PRECISION NOT NULL DEFAULT 0, "validUntil" TIMESTAMP(3), "notes" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Quote_pkey" PRIMARY KEY ("id"));
CREATE TABLE "QuoteItem" ("id" TEXT NOT NULL, "quoteId" TEXT NOT NULL, "name" TEXT NOT NULL, "qty" DOUBLE PRECISION NOT NULL, "unit" TEXT NOT NULL DEFAULT 'un', "unitPrice" DOUBLE PRECISION NOT NULL, "total" DOUBLE PRECISION NOT NULL, CONSTRAINT "QuoteItem_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Comment" ("id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "stageId" TEXT, "userId" TEXT NOT NULL, "content" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Comment_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Studio_slug_key" ON "Studio"("slug");
CREATE UNIQUE INDEX "StudioMember_userId_key" ON "StudioMember"("userId");
CREATE UNIQUE INDEX "Briefing_projectId_key" ON "Briefing"("projectId");

ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudioMember" ADD CONSTRAINT "StudioMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudioMember" ADD CONSTRAINT "StudioMember_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Stage" ADD CONSTRAINT "Stage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Deliverable" ADD CONSTRAINT "Deliverable_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Briefing" ADD CONSTRAINT "Briefing_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuoteItem" ADD CONSTRAINT "QuoteItem_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Stripe billing
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING','ACTIVE','PAST_DUE','CANCELED','UNPAID','INCOMPLETE');

CREATE TABLE "Subscription" (
  "id"                   TEXT NOT NULL,
  "studioId"             TEXT NOT NULL,
  "stripeCustomerId"     TEXT NOT NULL,
  "stripeSubscriptionId" TEXT,
  "stripePriceId"        TEXT,
  "plan"                 TEXT NOT NULL DEFAULT 'free',
  "status"               "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
  "currentPeriodStart"   TIMESTAMP(3),
  "currentPeriodEnd"     TIMESTAMP(3),
  "cancelAtPeriodEnd"    BOOLEAN NOT NULL DEFAULT false,
  "trialEnd"             TIMESTAMP(3),
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subscription_studioId_key"             ON "Subscription"("studioId");
CREATE UNIQUE INDEX "Subscription_stripeCustomerId_key"     ON "Subscription"("stripeCustomerId");
CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key" ON "Subscription"("stripeSubscriptionId");

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_studioId_fkey"
  FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Client Portal Token
CREATE TABLE "ClientToken" (
  "id"        TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "token"     TEXT NOT NULL,
  "active"    BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClientToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClientToken_projectId_key" ON "ClientToken"("projectId");
CREATE UNIQUE INDEX "ClientToken_token_key"     ON "ClientToken"("token");
ALTER TABLE "ClientToken" ADD CONSTRAINT "ClientToken_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Messaging system
CREATE TYPE "ChannelType"  AS ENUM ('TEAM','PROJECT','CLIENT');
CREATE TYPE "MessageType"  AS ENUM ('TEXT','FILE','STATUS_UPDATE','SYSTEM');

CREATE TABLE "Channel" (
  "id"        TEXT NOT NULL, "studioId" TEXT NOT NULL, "projectId" TEXT,
  "name"      TEXT NOT NULL, "type" "ChannelType" NOT NULL DEFAULT 'TEAM',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Channel_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ChannelMember" (
  "id" TEXT NOT NULL, "channelId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "lastRead" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChannelMember_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Message" (
  "id" TEXT NOT NULL, "channelId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "content" TEXT NOT NULL, "type" "MessageType" NOT NULL DEFAULT 'TEXT',
  "fileUrl" TEXT, "fileName" TEXT,
  "isFromClient" BOOLEAN NOT NULL DEFAULT false, "clientName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "editedAt" TIMESTAMP(3),
  CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChannelMember_channelId_userId_key" ON "ChannelMember"("channelId","userId");

ALTER TABLE "Channel"       ADD CONSTRAINT "Channel_studioId_fkey"        FOREIGN KEY ("studioId")  REFERENCES "Studio"("id")  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Channel"       ADD CONSTRAINT "Channel_projectId_fkey"        FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChannelMember" ADD CONSTRAINT "ChannelMember_channelId_fkey"  FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChannelMember" ADD CONSTRAINT "ChannelMember_userId_fkey"     FOREIGN KEY ("userId")    REFERENCES "User"("id")    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message"       ADD CONSTRAINT "Message_channelId_fkey"        FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message"       ADD CONSTRAINT "Message_userId_fkey"           FOREIGN KEY ("userId")    REFERENCES "User"("id")    ON DELETE CASCADE ON UPDATE CASCADE;

-- BriefingToken
CREATE TABLE "BriefingToken" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL,
  "token" TEXT NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BriefingToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BriefingToken_projectId_key" ON "BriefingToken"("projectId");
CREATE UNIQUE INDEX "BriefingToken_token_key" ON "BriefingToken"("token");
ALTER TABLE "BriefingToken" ADD CONSTRAINT "BriefingToken_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Deliverable extra columns
ALTER TABLE "Deliverable" ADD COLUMN IF NOT EXISTS "fileSize" INTEGER;
ALTER TABLE "Deliverable" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;
ALTER TABLE "Deliverable" ADD COLUMN IF NOT EXISTS "uploadedBy" TEXT;

-- Budget proposals
CREATE TABLE "BudgetProposal" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "studioId" TEXT NOT NULL,
  "title" TEXT NOT NULL, "area" DOUBLE PRECISION,
  "totalHours" DOUBLE PRECISION NOT NULL DEFAULT 0, "hourlyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "areaRate" DOUBLE PRECISION NOT NULL DEFAULT 0, "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "discount" DOUBLE PRECISION NOT NULL DEFAULT 0, "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'BRL', "validDays" INTEGER NOT NULL DEFAULT 30,
  "notes" TEXT, "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL DEFAULT 'draft', "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BudgetProposal_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BudgetItem" (
  "id" TEXT NOT NULL, "proposalId" TEXT NOT NULL, "category" TEXT NOT NULL,
  "description" TEXT NOT NULL, "unit" TEXT NOT NULL DEFAULT 'h',
  "qty" DOUBLE PRECISION NOT NULL, "unitPrice" DOUBLE PRECISION NOT NULL, "total" DOUBLE PRECISION NOT NULL,
  CONSTRAINT "BudgetItem_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "StageFile" (
  "id" TEXT NOT NULL, "stageId" TEXT NOT NULL, "deliverableId" TEXT,
  "uploadedById" TEXT NOT NULL, "name" TEXT NOT NULL, "url" TEXT NOT NULL,
  "size" INTEGER, "mimeType" TEXT, "description" TEXT,
  "visibleToClient" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StageFile_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "BudgetProposal" ADD CONSTRAINT "BudgetProposal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BudgetProposal" ADD CONSTRAINT "BudgetProposal_studioId_fkey"  FOREIGN KEY ("studioId")  REFERENCES "Studio"("id")  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BudgetItem"     ADD CONSTRAINT "BudgetItem_proposalId_fkey"    FOREIGN KEY ("proposalId") REFERENCES "BudgetProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StageFile"      ADD CONSTRAINT "StageFile_stageId_fkey"        FOREIGN KEY ("stageId")    REFERENCES "Stage"("id")    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StageFile"      ADD CONSTRAINT "StageFile_deliverableId_fkey"  FOREIGN KEY ("deliverableId") REFERENCES "Deliverable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StageFile"      ADD CONSTRAINT "StageFile_uploadedById_fkey"   FOREIGN KEY ("uploadedById")  REFERENCES "User"("id")   ON DELETE CASCADE ON UPDATE CASCADE;
