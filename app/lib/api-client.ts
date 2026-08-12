// Typed API client for all backend routes

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  name: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  type: string;
  status: string;
  progress: number;
  budget: number;
  spent: number;
  area?: number;
  address?: string;
  description?: string;
  tags: string[];
  isPriority: boolean;
  billingLocked?: boolean;
  startDate?: string;
  endDate?: string;
  dependsOnIds?: string[];
  createdAt: string;
  stages?: Stage[];
  timeEntries?: TimeEntry[];
  quotes?: Quote[];
  briefing?: Briefing;
  comments?: Comment[];
  _count?: { timeEntries: number; quotes: number; comments: number };
}

export interface Stage {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  status: "PENDENTE" | "EM_ANDAMENTO" | "APROVACAO" | "APROVADO" | "REPROVADO";
  progress: number;
  order: number;
  estimatedHours?: number | null; // horas previstas — alimenta o relatório de rentabilidade
  startDate?: string;
  endDate?: string;
  dependsOnIds?: string[];
  deliverables?: Deliverable[];
  comments?: Comment[];
}

export interface Deliverable {
  id: string;
  stageId: string;
  name: string;
  done: boolean;
  fileUrl?: string;
}

export interface TimeEntry {
  id: string;
  projectId: string;
  stageId?: string | null;
  userId: string;
  date: string;
  hours: number;
  description: string;
  billable: boolean;
  category: string;
  hourlyCost?: number;
  billableRate?: number;
  user?: { id: string; name: string; image?: string };
  project?: { id: string; name: string };
  stage?: { id: string; name: string } | null;
}

export interface SupplierMetrics {
  totalQuotes: number;
  approvalRate: number | null;
  avgDeliveryDays: number | null;
  onTimeRate: number | null;
}

export interface Supplier {
  id: string;
  studioId: string;
  name: string;
  category: string;
  contact?: string;
  email?: string;
  phone?: string;
  rating: number;
  notes?: string;
  active: boolean;
  _count?: { quotes: number };
  metrics?: SupplierMetrics;
}

export interface QuoteItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
  pricingMode?: "UNIT" | "FIXED";
  unitPriceCents?: number;
  totalCents?: number;
}

export interface Quote {
  id: string;
  projectId: string;
  supplierId: string;
  quoteRequestId?: string | null;
  status: "AGUARDANDO" | "RECEBIDA" | "APROVADA" | "REJEITADA";
  total: number;
  currency?: string;
  subtotalCents?: number;
  freightCents?: number;
  installationCents?: number;
  discountCents?: number;
  taxCents?: number;
  totalCents?: number;
  validUntil?: string;
  promisedDeliveryDate?: string | null;
  actualDeliveryDate?: string | null;
  notes?: string;
  createdAt: string;
  supplier?: Supplier;
  items?: QuoteItem[];
}

export interface QuoteRequestItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
}

export interface QuoteRequest {
  id: string;
  projectId: string;
  studioId: string;
  title: string;
  deadline?: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  items: QuoteRequestItem[];
  quotes: Quote[];
  comparison?: {
    bestPriceId: string | null;
    bestDeadlineId: string | null;
    bestValueId: string | null;
    answeredCount: number;
    totalSuppliers: number;
  };
}

export interface ProjectProfitability {
  budget: number;
  laborCost: number;
  laborBilled: number;
  supplierCost: number;
  totalCost: number;
  profit: number;
  marginPct: number;
  health: "green" | "yellow" | "red";
  stages: { stageId: string; name: string; estimatedHours: number | null; actualHours: number; pct: number | null; overBudget: boolean }[];
}

export interface TeamCapacityMember {
  userId: string; name: string; image?: string; role: string;
  weeklyCapacityHours: number; capacityForPeriod: number;
  hoursUsed: number; billableHours: number; plannedHours: number; forecastHours: number;
  utilizationPct: number; forecastUtilizationPct: number;
  status: "overbooked" | "high" | "normal" | "low";
}

export interface PlannedAllocation {
  id: string; userId: string; weekStart: string; plannedHours: number;
  stageId: string; stageName: string; projectId: string; projectName: string;
}

export interface CapacityProject {
  id: string;
  name: string;
  stages: { id: string; name: string; status: string }[];
}

export interface TeamCapacity {
  weekStart: string; weekStarts: string[]; weeks: number;
  members: TeamCapacityMember[];
  allocations: PlannedAllocation[];
  projects: CapacityProject[];
  teamAverageUtilization: number;
}

export interface Briefing {
  id: string;
  projectId: string;
  data: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  projectId: string;
  stageId?: string;
  userId: string;
  content: string;
  createdAt: string;
  user?: { id: string; name: string; image?: string };
}

export interface ChangeRequest {
  id: string;
  projectId: string;
  title: string;
  description: string;
  impactHours: number;
  impactAmount: number;
  impactDays: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  clientFeedback?: string | null;
  createdAt: string;
  decidedAt?: string | null;
  requestedBy?: { id: string; name?: string | null };
}

export interface ProjectInvoice {
  id: string;
  projectId: string;
  description: string;
  amountCents: number;
  issueDate: string;
  dueDate: string;
  status: "PENDING" | "PAID" | "VOID";
  paidAt?: string | null;
  notes?: string | null;
  paymentInstructions?: string | null;
  reminders?: { type: "DUE_SOON" | "DUE_TODAY" | "OVERDUE_3" | "OVERDUE_10"; sentAt: string }[];
  overdue: boolean;
}

export interface DashboardStats {
  totalBudget: number;
  totalSpent: number;
  totalHours: number;
  billableHours: number;
  activeProjects: number;
  pendingApprovals: number;
}

export interface Studio {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  plan: string;
  members: StudioMember[];
}

export interface StudioMember {
  id: string;
  userId: string;
  studioId: string;
  role: string;
  user: { id: string; name: string; email: string; image?: string };
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const api = {
  // Dashboard
  dashboard: {
    get: () => apiFetch<{ stats: DashboardStats; projects: Project[] }>("/api/dashboard"),
  },

  // Projects
  projects: {
    list: (params?: { status?: string; type?: string; q?: string }) => {
      const qs = params ? "?" + new URLSearchParams(params as any).toString() : "";
      return apiFetch<Project[]>(`/api/projects${qs}`);
    },
    get: (id: string) => apiFetch<Project>(`/api/projects/${id}`),
    create: (data: Partial<Project> & { createDefaultStages?: boolean }) =>
      apiFetch<Project>("/api/projects", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Project>) =>
      apiFetch<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      apiFetch<{ message: string }>(`/api/projects/${id}`, { method: "DELETE" }),
    setPriorities: (projectIds: string[]) =>
      apiFetch<{ projectIds: string[]; selectedPriorityCount: number; priorityLimit: number }>(
        "/api/projects/priorities",
        { method: "PATCH", body: JSON.stringify({ projectIds }) },
      ),
  },

  // Stages
  stages: {
    list: (projectId: string) => apiFetch<Stage[]>(`/api/projects/${projectId}/stages`),
    create: (projectId: string, data: Partial<Stage> & { deliverables?: string[] }) =>
      apiFetch<Stage>(`/api/projects/${projectId}/stages`, { method: "POST", body: JSON.stringify(data) }),
    update: (projectId: string, stageId: string, data: Partial<Stage> & { deliverables?: any[] }) =>
      apiFetch<Stage>(`/api/projects/${projectId}/stages/${stageId}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (projectId: string, stageId: string) =>
      apiFetch<{ message: string }>(`/api/projects/${projectId}/stages/${stageId}`, { method: "DELETE" }),
  },

  // Briefing
  briefing: {
    get: (projectId: string) => apiFetch<Briefing>(`/api/projects/${projectId}/briefing`),
    save: (projectId: string, data: Record<string, any>) =>
      apiFetch<Briefing>(`/api/projects/${projectId}/briefing`, {
        method: "PUT",
        body: JSON.stringify({ data }),
      }),
  },

  // Time entries
  timeEntries: {
    list: (params?: { projectId?: string; stageId?: string; from?: string; to?: string; userId?: string }) => {
      const qs = params ? "?" + new URLSearchParams(params as any).toString() : "";
      return apiFetch<{ entries: TimeEntry[]; totalHours: number; billableHours: number; totalCost: number; totalBilled: number }>(`/api/time-entries${qs}`);
    },
    create: (data: Omit<TimeEntry, "id" | "userId" | "user" | "project" | "stage" | "hourlyCost" | "billableRate">) =>
      apiFetch<TimeEntry>("/api/time-entries", { method: "POST", body: JSON.stringify(data) }),
  },

  // Suppliers
  suppliers: {
    list: (params?: { category?: string; q?: string; active?: string }) => {
      const qs = params ? "?" + new URLSearchParams(params as any).toString() : "";
      return apiFetch<Supplier[]>(`/api/suppliers${qs}`);
    },
    create: (data: Partial<Supplier>) =>
      apiFetch<Supplier>("/api/suppliers", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Supplier>) =>
      apiFetch<Supplier>(`/api/suppliers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      apiFetch<{ message: string }>(`/api/suppliers/${id}`, { method: "DELETE" }),
    // Ranking calculado (rating, taxa de aprovação, prazo médio, pontualidade)
    // — não editável manualmente, sempre derivado do histórico de cotações.
    ranking: (category?: string) => {
      const qs = category ? `?category=${encodeURIComponent(category)}` : "";
      return apiFetch<{ suppliers: Supplier[]; byCategory: Record<string, Supplier[]> }>(`/api/suppliers/ranking${qs}`);
    },
  },

  // Quotes
  quotes: {
    list: (projectId: string) => apiFetch<Quote[]>(`/api/projects/${projectId}/quotes`),
    create: (projectId: string, data: any) =>
      apiFetch<Quote>(`/api/projects/${projectId}/quotes`, { method: "POST", body: JSON.stringify(data) }),
    updateStatus: (projectId: string, quoteId: string, status: Quote["status"]) =>
      apiFetch<Quote>(`/api/projects/${projectId}/quotes`, { method: "PATCH", body: JSON.stringify({ quoteId, status }) }),
    markDelivered: (projectId: string, quoteId: string, actualDeliveryDate: string) =>
      apiFetch<Quote>(`/api/projects/${projectId}/quotes`, { method: "PATCH", body: JSON.stringify({ quoteId, actualDeliveryDate }) }),
  },

  // Quote Requests — solicitar cotação a N fornecedores, comparar lado a lado
  quoteRequests: {
    list: (projectId: string) => apiFetch<QuoteRequest[]>(`/api/projects/${projectId}/quote-requests`),
    get: (projectId: string, requestId: string) =>
      apiFetch<QuoteRequest>(`/api/projects/${projectId}/quote-requests/${requestId}`),
    create: (projectId: string, data: { title: string; deadline?: string; items: { name: string; qty: number; unit: string }[]; supplierIds: string[] }) =>
      apiFetch<QuoteRequest>(`/api/projects/${projectId}/quote-requests`, { method: "POST", body: JSON.stringify(data) }),
    answer: (projectId: string, requestId: string, data: { quoteId: string; items: any[]; promisedDeliveryDate?: string; notes?: string }) =>
      apiFetch<Quote>(`/api/projects/${projectId}/quote-requests/${requestId}`, { method: "PATCH", body: JSON.stringify({ action: "answer", ...data }) }),
    approve: (projectId: string, requestId: string, quoteId: string) =>
      apiFetch<QuoteRequest>(`/api/projects/${projectId}/quote-requests/${requestId}`, { method: "PATCH", body: JSON.stringify({ action: "approve", quoteId }) }),
    delete: (projectId: string, requestId: string) =>
      apiFetch<{ message: string }>(`/api/projects/${projectId}/quote-requests/${requestId}`, { method: "DELETE" }),
  },

  // Profitability — orçado vs custo real por projeto
  profitability: {
    get: (projectId: string) => apiFetch<ProjectProfitability>(`/api/projects/${projectId}/profitability`),
  },

  // Team — dashboard de capacidade de equipe
  team: {
    capacity: (weeks?: number) => apiFetch<TeamCapacity>(`/api/team/capacity${weeks ? `?weeks=${weeks}` : ""}`),
    saveAllocation: (data: { userId: string; stageId: string; weekStart: string; plannedHours: number }) =>
      apiFetch<{ id: string }>("/api/team/capacity/allocations", { method: "POST", body: JSON.stringify(data) }),
    deleteAllocation: (id: string) => apiFetch<{ message: string }>("/api/team/capacity/allocations", { method: "DELETE", body: JSON.stringify({ id }) }),
  },

  // Suppliers — adicionar ranking method
  suppliersRanking: {
    get: (category?: string) => apiFetch<{ suppliers: Supplier[]; byCategory: Record<string, Supplier[]> }>(`/api/suppliers/ranking${category ? `?category=${encodeURIComponent(category)}` : ""}`),
  },

  // Comments
  comments: {
    list: (projectId: string, stageId?: string) => {
      const qs = stageId ? `?stageId=${stageId}` : "";
      return apiFetch<Comment[]>(`/api/projects/${projectId}/comments${qs}`);
    },
    create: (projectId: string, content: string, stageId?: string) =>
      apiFetch<Comment>(`/api/projects/${projectId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content, stageId }),
      }),
  },

  changeRequests: {
    list: (projectId: string) => apiFetch<ChangeRequest[]>(`/api/projects/${projectId}/change-requests`),
    create: (projectId: string, data: Pick<ChangeRequest, "title" | "description" | "impactHours" | "impactAmount" | "impactDays">) =>
      apiFetch<ChangeRequest>(`/api/projects/${projectId}/change-requests`, { method: "POST", body: JSON.stringify(data) }),
  },

  invoices: {
    list: (projectId: string) => apiFetch<ProjectInvoice[]>(`/api/projects/${projectId}/invoices`),
    create: (projectId: string, data: Pick<ProjectInvoice, "description" | "amountCents" | "dueDate"> & { notes?: string; paymentInstructions?: string }) =>
      apiFetch<ProjectInvoice>(`/api/projects/${projectId}/invoices`, { method: "POST", body: JSON.stringify(data) }),
    updateStatus: (projectId: string, invoiceId: string, action: "markPaid" | "reopen" | "void") =>
      apiFetch<ProjectInvoice>(`/api/projects/${projectId}/invoices/${invoiceId}`, { method: "PATCH", body: JSON.stringify({ action }) }),
  },

  // Studio
  studio: {
    get: () => apiFetch<Studio>("/api/studio"),
    update: (data: Partial<Studio>) =>
      apiFetch<Studio>("/api/studio", { method: "PATCH", body: JSON.stringify(data) }),
    members: {
      list: () => apiFetch<StudioMember[]>("/api/studio/members"),
      invite: (email: string, role: string) =>
        apiFetch<{ invitation: { id: string; email: string; role: string; expiresAt: string }; message: string }>("/api/studio/members", { method: "POST", body: JSON.stringify({ email, role }) }),
      updateRole: (memberId: string, role: string) =>
        apiFetch<StudioMember>("/api/studio/members", { method: "PATCH", body: JSON.stringify({ memberId, role }) }),
      remove: (memberId: string) =>
        apiFetch<{ message: string }>(`/api/studio/members?memberId=${memberId}`, { method: "DELETE" }),
    },
  },
};
