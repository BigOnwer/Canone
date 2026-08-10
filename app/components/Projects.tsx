"use client";
import { useEffect, useState } from "react";
import { api, type Project } from "../lib/api-client";
import { Plus, Search, ArrowRight, MapPin, Users, Clock, Loader2, X, AlertCircle } from "lucide-react";

const statusColors: Record<string, string> = {
  BRIEFING: "bg-slate-100 text-slate-600 border-slate-200",
  CONCEITO: "bg-amber-100 text-amber-700 border-amber-200",
  ANTEPROJETO: "bg-blue-100 text-blue-700 border-blue-200",
  EXECUTIVO: "bg-violet-100 text-violet-700 border-violet-200",
  OBRA: "bg-orange-100 text-orange-700 border-orange-200",
  ENTREGUE: "bg-green-100 text-green-700 border-green-200",
  PAUSADO: "bg-slate-100 text-slate-500 border-slate-200",
  CANCELADO: "bg-red-100 text-red-500 border-red-200",
};
const statusLabel: Record<string, string> = {
  BRIEFING:"Briefing",CONCEITO:"Conceito",ANTEPROJETO:"Anteprojeto",
  EXECUTIVO:"Executivo",OBRA:"Em Obra",ENTREGUE:"Entregue",
  PAUSADO:"Pausado",CANCELADO:"Cancelado",
};

const typeLabel: Record<string, string> = {
  residencial:"Residencial", comercial:"Comercial", corporativo:"Corporativo",
};

function NewProjectModal({ onClose, onCreated }: { onClose: () => void; onCreated: (p: Project) => void }) {
  const [form, setForm] = useState({
    name: "", clientName: "", clientEmail: "", clientPhone: "",
    type: "residencial", budget: "", area: "", address: "",
    description: "", startDate: "", endDate: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const project = await api.projects.create({
        ...form,
        budget: Number(form.budget) || 0,
        area: form.area ? Number(form.area) : undefined,
        createDefaultStages: true,
      });
      onCreated(project);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-violet-100">
          <h2 className="font-bold text-violet-900">Novo Projeto</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl">
              <AlertCircle size={14}/> {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nome do projeto *</label>
              <input value={form.name} onChange={e=>set("name",e.target.value)} required placeholder="Ex: Residência Silva"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Cliente *</label>
              <input value={form.clientName} onChange={e=>set("clientName",e.target.value)} required placeholder="Nome do cliente"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Tipo</label>
              <select value={form.type} onChange={e=>set("type",e.target.value)}
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white">
                <option value="residencial">Residencial</option>
                <option value="comercial">Comercial</option>
                <option value="corporativo">Corporativo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email do cliente</label>
              <input type="email" value={form.clientEmail} onChange={e=>set("clientEmail",e.target.value)} placeholder="email@cliente.com"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Telefone do cliente</label>
              <input value={form.clientPhone} onChange={e=>set("clientPhone",e.target.value)} placeholder="(11) 99999-9999"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Orçamento (R$)</label>
              <input type="number" value={form.budget} onChange={e=>set("budget",e.target.value)} placeholder="0"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Área (m²)</label>
              <input type="number" value={form.area} onChange={e=>set("area",e.target.value)} placeholder="0"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Endereço</label>
              <input value={form.address} onChange={e=>set("address",e.target.value)} placeholder="Cidade, Estado"
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Início</label>
              <input type="date" value={form.startDate} onChange={e=>set("startDate",e.target.value)}
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Previsão de entrega</label>
              <input type="date" value={form.endDate} onChange={e=>set("endDate",e.target.value)}
                className="w-full border border-violet-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
          </div>
          <div className="bg-violet-50 rounded-xl p-3 text-xs text-violet-600 border border-violet-100">
            ✓ As etapas padrão serão criadas automaticamente (Briefing → Executivo → Obra)
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50">
              Cancelar
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={14} className="animate-spin"/> Criando...</> : "Criar Projeto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props { onSelectProject: (id: string) => void; }

export default function Projects({ onSelectProject }: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("todos");
  const [showModal, setShowModal] = useState(false);

  const load = () => {
    setLoading(true);
    api.projects.list()
      .then(setProjects)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = projects.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.clientName.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "todos" || p.type === filterType;
    return matchSearch && matchType;
  });

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400"/></div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {showModal && <NewProjectModal onClose={() => setShowModal(false)} onCreated={p => { setProjects(prev => [p, ...prev]); setShowModal(false); }}/>}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-violet-900">Projetos</h1>
          <p className="text-slate-400 text-sm mt-0.5">{projects.length} projetos</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-violet-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-violet-700 transition-colors shadow-sm shadow-violet-200">
          <Plus size={15}/> Novo Projeto
        </button>
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar projeto ou cliente..."
            className="w-full pl-9 pr-4 py-2.5 border border-violet-100 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 text-slate-700 placeholder-slate-400"/>
        </div>
        <div className="flex items-center gap-2">
          {["todos","residencial","comercial","corporativo"].map(type => (
            <button key={type} onClick={() => setFilterType(type)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize ${filterType === type ? "bg-violet-600 text-white shadow-sm" : "bg-white border border-violet-100 text-slate-500 hover:border-violet-300"}`}>
              {type === "todos" ? "Todos" : typeLabel[type]}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="text-red-500 text-sm mb-4">{error}</div>}

      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <FolderOpen size={40} className="text-violet-200 mx-auto mb-4"/>
          <p className="text-slate-400">Nenhum projeto encontrado</p>
          <button onClick={() => setShowModal(true)} className="mt-4 bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
            Criar primeiro projeto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {filtered.map(project => (
            <div key={project.id} onClick={() => onSelectProject(project.id)}
              className="bg-white rounded-2xl border border-violet-100 p-5 cursor-pointer hover:border-violet-300 hover:shadow-md hover:shadow-violet-100 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center font-bold text-violet-700 text-sm">
                    {project.clientName.slice(0,2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-violet-900 text-sm group-hover:text-violet-700">{project.name}</h3>
                    <p className="text-xs text-slate-400">{project.clientName}</p>
                  </div>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${statusColors[project.status] ?? "bg-slate-100 text-slate-500 border-slate-200"}`}>
                  {statusLabel[project.status] ?? project.status}
                </span>
              </div>
              <div className="mb-4">
                <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                  <span>Progresso geral</span>
                  <span className="font-semibold text-violet-600">{project.progress}%</span>
                </div>
                <div className="h-2 bg-violet-50 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-400 to-violet-600 rounded-full transition-all" style={{ width: `${project.progress}%` }}/>
                </div>
              </div>
              {project.stages && project.stages.length > 0 && (
                <div className="flex gap-1 mb-4 flex-wrap">
                  {project.stages.map(stage => (
                    <span key={stage.id} className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      stage.status==="APROVADO"?"bg-green-100 text-green-600":
                      stage.status==="EM_ANDAMENTO"?"bg-violet-100 text-violet-600":
                      stage.status==="APROVACAO"?"bg-amber-100 text-amber-600":"bg-slate-100 text-slate-400"}`}>
                      {stage.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between pt-3 border-t border-violet-50">
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  {project.address && <span className="flex items-center gap-1"><MapPin size={11}/>{project.address.split(",")[0]}</span>}
                  {project.area && <span>{project.area}m²</span>}
                  {project.budget > 0 && <span>R$ {(project.budget/1000).toFixed(0)}k</span>}
                </div>
                <ArrowRight size={14} className="text-violet-300 group-hover:text-violet-500 transition-colors"/>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FolderOpen({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"/>
    </svg>
  );
}
