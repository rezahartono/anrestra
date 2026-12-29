import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAppStore } from "./store";
import { syncResolutions } from "./db";
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, Check, CheckCircle2, ChevronDown,
  Circle, Download, Ellipsis, Flag, Heart, LayoutDashboard, Leaf, LogOut,
  Menu, Plus, Search, Settings, Sparkles, Target, Trash2, TrendingUp, X
} from "lucide-react";
import "./styles.css";

const queryClient = new QueryClient();

const AREAS = [
  { id:"health", name:"Kesehatan fisik", icon:"💪", color:"#d9f3e1" },
  { id:"mental", name:"Kesehatan mental", icon:"🧘", color:"#e6e0f5" },
  { id:"career", name:"Karier & pekerjaan", icon:"💼", color:"#dcecfa" },
  { id:"finance", name:"Keuangan pribadi", icon:"💰", color:"#fef7d6" },
  { id:"learning", name:"Pendidikan & pembelajaran", icon:"📚", color:"#fde0ec" },
  { id:"family", name:"Hubungan & keluarga", icon:"❤️", color:"#ffe8d4" },
  { id:"growth", name:"Pengembangan diri", icon:"🌱", color:"#d9f3e1" }
];

const INITIAL_RESOLUTIONS = [];

const INITIAL_CHECKINS = [];

const INITIAL_NOTIFICATIONS = [
];

const statusLabels = { active:"Aktif", draft:"Draf", paused:"Ditunda", achieved:"Tercapai", not_achieved:"Belum tercapai", cancelled:"Dibatalkan", archived:"Diarsipkan" };
const priorityLabels = { high:"Tinggi", medium:"Sedang", low:"Rendah" };
const currentYear = new Date().getFullYear();
const availableYears = Array.from({length:7},(_,i)=>String(currentYear+1-i)).sort((a,b)=>Number(b)-Number(a));
const areaById = id => AREAS.find(a => a.id === id);
const languageText={
  id:{dashboard:"Ringkasan",resolutions:"Resolusiku",checkins:"Check-in & review",notifications:"Notifikasi",areas:"Area kehidupan",settings:"Pengaturan",newResolution:"Resolusi baru",privateSpace:"Ruang pribadi",profile:"Pengaturan",profileDesc:"Atur identitas, preferensi, dan cara aplikasi menyimpan data pribadimu.",language:"Bahasa",languageHelp:"Bahasa antarmuka aplikasi.",save:"Simpan perubahan"},
  en:{dashboard:"Overview",resolutions:"My resolutions",checkins:"Check-in & review",notifications:"Notifications",areas:"Life areas",settings:"Settings",newResolution:"New resolution",privateSpace:"Personal space",profile:"Settings",profileDesc:"Manage your identity, preferences, and how your data is stored.",language:"Language",languageHelp:"Application interface language.",save:"Save changes"}
};
const t=(locale,key)=>languageText[locale]?.[key]||languageText.id[key]||key;
const pct = r => r.type === "qualitative" ? Math.min(100, Math.round(r.current/r.target*100)) : Math.min(100, Math.round(r.current/r.target*100));
const formatValue = (r, value) => r.unit === "Rp" ? `Rp${Number(value).toLocaleString("id-ID")}` : `${Number(value).toLocaleString("id-ID")} ${r.unit}`;

function App(){
  const [page,setPage]=useState("dashboard");
  const [mobileNav,setMobileNav]=useState(false);
  const resolutions = useAppStore((s) => s.resolutions) || INITIAL_RESOLUTIONS;
  const areas = useAppStore((s) => s.areas) || AREAS;
  const checkins = useAppStore((s) => s.checkins) || INITIAL_CHECKINS;
  const profile = useAppStore((s) => s.profile) || {name:"",email:"",timezone:"Asia/Jakarta",reminders:true,locale:"id"};
  const notifications = useAppStore((s) => s.notifications) || INITIAL_NOTIFICATIONS;
  const onboardingComplete = useAppStore((s) => s.onboardingComplete);
  const setResolutions = useAppStore((s) => s.setResolutions);
  const setAreas = useAppStore((s) => s.setAreas);
  const setCheckins = useAppStore((s) => s.setCheckins);
  const setProfile = useAppStore((s) => s.setProfile);
  const setNotifications = useAppStore((s) => s.setNotifications);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const [modal,setModal]=useState(null);
  const [selected,setSelected]=useState(null);
  const [toast,setToast]=useState("");
  const [year,setYear]=useState(String(currentYear));
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("all");
  const [setupOpen,setSetupOpen]=useState(!onboardingComplete);
  const [installPrompt,setInstallPrompt]=useState(null);
  const [isInstalled,setIsInstalled]=useState(() => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
  const unreadCount=notifications.filter(n=>!n.read).length;
  const locale=profile.locale||"id";
  useEffect(()=>{document.documentElement.lang=locale;document.title=locale==="id"?"Anrestra - Annual Resolution Tracker":"Anrestra - Annual Resolution Tracker"},[locale]);
  const { data: dashboardSummary } = useQuery({
    queryKey:["dashboard",year,resolutions],
    queryFn: async()=> {
      await syncResolutions(resolutions);
      const activeResolutions = resolutions.filter(r=>r.status==="active");
      return {
        activeCount: activeResolutions.length,
        averageProgress: activeResolutions.length ? Math.round(activeResolutions.reduce((sum,r)=>sum+pct(r),0)/activeResolutions.length) : 0,
        completedSteps: activeResolutions.reduce((sum,r)=>sum+r.steps.filter(s=>s.done).length,0)
      };
    }
  });
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),3200);return()=>clearTimeout(t)}},[toast]);
  useEffect(()=>{
    const onBeforeInstall=e=>{
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled=()=>{setInstallPrompt(null);setIsInstalled(true);setToast("Anrestra berhasil dipasang sebagai aplikasi")};
    window.addEventListener("beforeinstallprompt",onBeforeInstall);
    window.addEventListener("appinstalled",onInstalled);
    return ()=>{
      window.removeEventListener("beforeinstallprompt",onBeforeInstall);
      window.removeEventListener("appinstalled",onInstalled);
    };
  },[]);
  const installApp=async()=>{
    if(!installPrompt){
      setToast("Pemasangan belum tersedia. Gunakan menu browser untuk memasang aplikasi.");
      return;
    }
    await installPrompt.prompt();
    const choice=await installPrompt.userChoice;
    if(choice.outcome==="accepted") setToast("Pemasangan aplikasi sedang diproses");
    setInstallPrompt(null);
  };
  const active = resolutions.filter(r=>r.status==="active");
  const avg = dashboardSummary?.averageProgress ?? (active.length ? Math.round(active.reduce((a,r)=>a+pct(r),0)/active.length) : 0);
  const navigate=p=>{setPage(p);setMobileNav(false);window.scrollTo({top:0,behavior:"smooth"})};
  const openResolution=r=>{setSelected(r);setModal("detail")};
  const saveResolution=data=>{
    if(data.id)setResolutions(prev=>(prev||INITIAL_RESOLUTIONS).map(r=>r.id===data.id?data:r));
    else setResolutions(prev=>[...(prev||INITIAL_RESOLUTIONS),{...data,id:`r${Date.now()}`,createdAt:new Date().toISOString().slice(0,10),current:0,steps:[]}]);
    setModal(null);setToast(data.id?"Resolusi berhasil diperbarui":"Resolusi baru berhasil dibuat");
  };
  const updateResolution=(id,patch)=>setResolutions(prev=>(prev||INITIAL_RESOLUTIONS).map(r=>r.id===id?{...r,...patch}:r));
  const recordProgress=(id,value,note)=>{setResolutions(prev=>(prev||INITIAL_RESOLUTIONS).map(r=>r.id===id?{...r,current:Number(value)}:r));setModal(null);setToast("Progres berhasil dicatat");};
  const exportData=(type)=>{
    const blob=type==="json"?new Blob([JSON.stringify({resolutions,checkins,areas},null,2)],{type:"application/json"}):new Blob([[["Judul","Area","Status","Progres","Tenggat"],...resolutions.map(r=>[r.title,areaById(r.areaId)?.name||"",statusLabels[r.status],pct(r)+"%",r.due])].map(x=>x.map(v=>`"${String(v).replaceAll('"','""')}"`).join(",")).join("\n")],{type:"text/csv;charset=utf-8"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`anrestra-export-${year}.${type}`;a.click();URL.revokeObjectURL(a.href);setToast(`Data berhasil diekspor sebagai ${type.toUpperCase()}`);
  };

  const finishSetup=(data)=>{
    setProfile(data.profile);
    setAreas(prev=>(prev||AREAS).map(area=>({...area,isActive:data.areaIds.includes(area.id)})));
    setYear(data.year);
    completeOnboarding();
    setSetupOpen(false);
    setToast(`Selamat datang, ${data.profile.name.split(" ")[0]}! Rencana pribadimu siap.`);
  };

  return <div className="app min-h-screen">
    {mobileNav && <div className="nav-overlay" onClick={()=>setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="brand"><span className="brand-mark"><Target size={22}/></span><span>anrestra</span></div>
      <label className="year-select" htmlFor="sidebar-year">
        <CalendarDays size={16}/>
        <select id="sidebar-year" value={year} onChange={e=>setYear(e.target.value)} aria-label="Pilih tahun rencana">
          {availableYears.map(y=><option key={y} value={y}>{y}</option>)}
        </select>
        <ChevronDown size={14}/>
      </label>
      <nav>
        <div className="nav-label">{locale==="id"?"RUANG PRIBADI":"PERSONAL SPACE"}</div>
        <NavItem icon={LayoutDashboard} label={t(locale,"dashboard")} active={page==="dashboard"} onClick={()=>navigate("dashboard")}/>
        <NavItem icon={Target} label={t(locale,"resolutions")} active={page==="resolutions"} onClick={()=>navigate("resolutions")} count={resolutions.length}/>
        <NavItem icon={CheckCircle2} label={t(locale,"checkins")} active={page==="checkins"} onClick={()=>navigate("checkins")}/>
        <NavItem icon={Bell} label={t(locale,"notifications")} active={page==="notifications"} onClick={()=>navigate("notifications")} count={unreadCount}/>
        <NavItem icon={Leaf} label={t(locale,"areas")} active={page==="areas"} onClick={()=>navigate("areas")}/>
        <div className="nav-label nav-label-spaced">LAINNYA</div>
        <NavItem icon={Settings} label={t(locale,"settings")} active={page==="settings"} onClick={()=>navigate("settings")}/>
      </nav>
      <div className="sidebar-bottom">
        {!isInstalled&&<button className="install-app-button" onClick={installApp}><span><Target size={18}/></span><div><strong>Pasang Anrestra</strong><small>Gunakan seperti aplikasi</small></div></button>}
        <div className="inspiration"><Sparkles size={18}/><p><strong>Progress, not perfection.</strong><br/>Langkah kecil tetap berarti.</p></div>
        <button className="profile-button" onClick={()=>navigate("settings")}><span className="avatar">{profile.name?profile.name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase(): "AN"}</span><span><strong>{profile.name||"Profil belum diisi"}</strong><small>Rencana pribadi</small></span><Ellipsis size={18}/></button>
      </div>
    </aside>
    <main>
      <header className="topbar">
        <button className="icon-button mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Buka menu"><Menu size={21}/></button>
        <div className="breadcrumb"><span>Ruang pribadi</span><span>/</span><strong>{({dashboard:"Ringkasan",resolutions:"Resolusiku",checkins:"Check-in & review",areas:"Area kehidupan",notifications:"Notifikasi",settings:"Pengaturan"})[page]}</strong></div>
        <div className="top-actions"><button className="icon-button notification" onClick={()=>navigate("notifications")} aria-label={locale==="id"?`Buka notifikasi${unreadCount?`, ${unreadCount} belum dibaca`:""}`:"Open notifications"}><Bell size={19}/>{unreadCount>0&&<i/>}</button>{!isInstalled&&installPrompt&&<button className="button install-header-button" onClick={installApp}><Download size={16}/> {locale==="id"?"Pasang aplikasi":"Install app"}</button>}<button className="button primary" onClick={()=>setModal("new")}><Plus size={18}/> {t(locale,"newResolution")}</button></div>
      </header>
      <div className="content mx-auto">
        {page==="dashboard"&&<Dashboard resolutions={resolutions} active={active} avg={avg} year={year} navigate={navigate} openResolution={openResolution} setModal={setModal} checkins={checkins} summary={dashboardSummary}/>}
        {page==="resolutions"&&<Resolutions resolutions={resolutions} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} openResolution={openResolution} setModal={setModal} updateResolution={updateResolution}/>}
        {page==="checkins"&&<CheckIns checkins={checkins} setCheckins={setCheckins} setToast={setToast}/>}
        {page==="areas"&&<Areas areas={areas} resolutions={resolutions} setAreas={setAreas} setToast={setToast}/>}
        {page==="notifications"&&<Notifications notifications={notifications} setNotifications={setNotifications} profile={profile} navigate={navigate} setToast={setToast}/>}
        {page==="settings"&&<SettingsPage profile={profile} setProfile={setProfile} exportData={exportData} setToast={setToast} installPrompt={installPrompt} installApp={installApp} isInstalled={isInstalled}/>}
      </div>
    </main>
    {modal==="new"&&<ResolutionForm areas={areas} onSave={saveResolution} onClose={()=>setModal(null)}/>}
    {modal==="detail"&&selected&&<ResolutionDetail resolution={selected} updateResolution={updateResolution} onClose={()=>setModal(null)} onProgress={()=>setModal("progress")} onEdit={()=>setModal("edit")}/>}
    {modal==="edit"&&selected&&<ResolutionForm areas={areas} initial={selected} onSave={saveResolution} onClose={()=>setModal(null)}/>}
    {modal==="progress"&&selected&&<ProgressModal resolution={selected} onSave={(v,n)=>recordProgress(selected.id,v,n)} onClose={()=>setModal(null)}/>}
    {toast&&<div className="toast"><CheckCircle2 size={18}/>{toast}</div>}
    {setupOpen&&<ProfileSetupWizard areas={areas} initialProfile={profile} initialYear={year} onComplete={finishSetup} />}
  </div>
}

function NavItem({icon:Icon,label,active,onClick,count}){return <button className={`nav-item ${active?"active":""}`} onClick={onClick}><Icon size={19}/><span>{label}</span>{count!=null&&<em>{count}</em>}</button>}

function Dashboard({resolutions,active,avg,year,navigate,openResolution,setModal,checkins}){
  const near=active.slice().sort((a,b)=>new Date(a.due)-new Date(b.due)).slice(0,3);
  return <>
    <section className="page-heading">
      <div><p className="eyebrow">SELAMAT DATANG KEMBALI</p><h1>Tahunmu, selangkah demi selangkah.</h1><p>Fokus pada kemajuan yang berarti, bukan kesempurnaan.</p></div>
      <button className="button secondary" onClick={()=>navigate("checkins")}><CheckCircle2 size={17}/> Check-in mingguan</button>
    </section>
    <section className="hero-summary">
      <div className="hero-copy"><span className="pill pill-light">RINGKASAN TAHUN {year}</span><h2>Kemajuanmu terlihat nyata.</h2><p>Dari resolusi yang kamu buat, terus lanjutkan langkah kecil yang sudah berjalan.</p><button className="button on-dark" onClick={()=>navigate("resolutions")}>Lihat semua resolusi <ArrowRight size={16}/></button></div>
      <div className="progress-overview"><div className="ring" style={{"--progress":`${avg}%`}}><span>{avg}<small>%</small></span></div><div><strong>Rata-rata progres</strong><span>{active.length} resolusi aktif</span></div></div>
      <div className="hero-art"><i/><i/><i/><i/></div>
    </section>
    <section className="stats-grid">
      <StatCard icon={Target} label="Resolusi aktif" value={active.length} detail={`dari ${resolutions.length} resolusi`} tint="lavender"/>
      <StatCard icon={TrendingUp} label="Rata-rata progres" value={`${avg}%`} detail="terus bergerak maju" tint="mint"/>
      <StatCard icon={CheckCircle2} label="Langkah selesai" value={active.reduce((a,r)=>a+r.steps.filter(s=>s.done).length,0)} detail="langkah kecil berarti" tint="peach"/>
      <StatCard icon={CalendarDays} label="Check-in terakhir" value={checkins.length} detail="catatan mingguan" tint="sky"/>
    </section>
    <div className="dashboard-grid">
      <section className="panel">
        <div className="panel-heading"><div><h3>Resolusi terdekat</h3><p>Prioritas yang perlu mendapat perhatian.</p></div><button className="link-button" onClick={()=>navigate("resolutions")}>Lihat semua <ArrowRight size={15}/></button></div>
        <div className="resolution-list">
          {near.map(r=><ResolutionRow key={r.id} resolution={r} onClick={()=>openResolution(r)}/>)}
        </div>
      </section>
      <section className="panel next-panel">
        <div className="panel-heading"><div><h3>Langkah berikutnya</h3><p>Pilih satu langkah hari ini.</p></div></div>
        {active.slice(0,3).flatMap(r=>r.steps.filter(s=>!s.done).slice(0,1).map(s=>({r,s}))).map(({r,s})=><button className="next-step" key={s.id} onClick={()=>openResolution(r)}><span className="check-circle"><Circle size={20}/></span><span><strong>{s.title}</strong><small>{r.title}</small></span><span className="step-area" style={{background:areaById(r.areaId)?.color}}>{areaById(r.areaId)?.icon}</span></button>)}
      </section>
    </div>
    <section className="reflection-banner"><div className="reflection-icon"><Sparkles size={22}/></div><div><h3>Waktunya berhenti sejenak?</h3><p>Tinjau minggu ini untuk mengenali kemajuan dan menentukan langkah berikutnya.</p></div><button className="button primary" onClick={()=>navigate("checkins")}>Mulai check-in</button></section>
  </>
}

function StatCard({icon:Icon,label,value,detail,tint}){return <div className="stat-card"><span className={`stat-icon ${tint}`}><Icon size={20}/></span><div><p>{label}</p><strong>{value}</strong><small>{detail}</small></div></div>}

function ResolutionRow({resolution:r,onClick}){const area=areaById(r.areaId);return <button className="resolution-row" onClick={onClick}><span className="area-icon" style={{background:area?.color}}>{area?.icon}</span><span className="resolution-main"><strong>{r.title}</strong><small>{area?.name} · Tenggat {new Date(r.due).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}</small><span className="progress-track"><i style={{width:`${pct(r)}%`}}/></span></span><span className="resolution-progress"><strong>{pct(r)}%</strong><small>{formatValue(r,r.current)} dari {formatValue(r,r.target)}</small></span><ChevronDown size={16}/></button>}

function Resolutions({resolutions,search,setSearch,filter,setFilter,openResolution,setModal,updateResolution}){const filtered=resolutions.filter(r=>(filter==="all"||r.status===filter)&&`${r.title} ${areaById(r.areaId)?.name}`.toLowerCase().includes(search.toLowerCase()));return <>
  <section className="page-heading"><div><p className="eyebrow">TUJUAN TAHUN 2026</p><h1>Resolusiku</h1><p>Kelola tujuan, ubah rencana, dan rayakan kemajuanmu.</p></div><button className="button primary" onClick={()=>setModal("new")}><Plus size={18}/> Resolusi baru</button></section>
  <section className="toolbar"><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari resolusi atau area..."/></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Semua status</option><option value="active">Aktif</option><option value="draft">Draf</option><option value="paused">Ditunda</option><option value="achieved">Tercapai</option></select></section>
  <div className="resolution-grid">{filtered.map(r=><article className="resolution-card" key={r.id} onClick={()=>openResolution(r)}><div className="card-top"><span className="area-icon" style={{background:areaById(r.areaId)?.color}}>{areaById(r.areaId)?.icon}</span><span className={`badge ${r.status}`}>{statusLabels[r.status]}</span><button className="icon-button" onClick={e=>{e.stopPropagation();openResolution(r)}} aria-label="Opsi resolusi"><Ellipsis size={18}/></button></div><h3>{r.title}</h3><p>{r.description}</p><div className="card-meta"><span>{areaById(r.areaId)?.name}</span><span className={`priority ${r.priority}`}><Flag size={13}/>{priorityLabels[r.priority]}</span></div><div className="card-progress-label"><span>Progres</span><strong>{pct(r)}%</strong></div><div className="progress-track"><i style={{width:`${pct(r)}%`}}/></div><div className="card-footer"><span>{formatValue(r,r.current)} <small>dari {formatValue(r,r.target)}</small></span><span>Tenggat {new Date(r.due).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}</span></div></article>)}</div>
  {!filtered.length&&<EmptyState icon={Target} title="Tidak ada resolusi ditemukan" text="Coba kata kunci atau filter status lain." action="Buat resolusi" onAction={()=>setModal("new")}/>}
</>;
}

const resolutionSchema = z.object({
  title: z.string().trim().min(3,"Judul minimal 3 karakter."),
  description: z.string().optional().default(""),
  areaId: z.string().min(1,"Pilih area kehidupan."),
  type: z.enum(["numeric","habit","milestone","qualitative"]),
  success: z.string().trim().min(3,"Kriteria sukses wajib diisi."),
  target: z.coerce.number().min(1,"Target harus lebih dari 0."),
  unit: z.string().optional().default(""),
  due: z.string().min(1,"Tenggat wajib diisi."),
  priority: z.enum(["low","medium","high"]),
  status: z.enum(["draft","active","paused","achieved","not_achieved","cancelled","archived"])
});

function ResolutionForm({areas,onSave,onClose,initial}) {
  const {register,handleSubmit,setValue,watch,formState:{errors}}=useForm({
    resolver:zodResolver(resolutionSchema),
    defaultValues:{
      title:initial?.title||"", description:initial?.description||"",
      areaId:initial?.areaId||areas[0]?.id, type:initial?.type||"numeric",
      success:initial?.success||"", target:initial?.target||"", unit:initial?.unit||"",
      due:initial?.due||"2026-12-31", priority:initial?.priority||"medium",
      status:initial?.status||"draft"
    }
  });
  const goalType=watch("type");
  const submit=(data)=>onSave({...data,current:initial?.current||0,steps:initial?.steps||[],id:initial?.id});
  return <Modal title={initial?"Ubah resolusi":"Resolusi baru"} subtitle="Buat tujuan yang jelas dan dapat ditindaklanjuti." onClose={onClose}>
    <form onSubmit={handleSubmit(submit)} className="form">
      <label>Judul resolusi<input autoFocus {...register("title")} placeholder="Contoh: Membaca 24 buku"/>{errors.title&&<small className="form-error">{errors.title.message}</small>}</label>
      <label>Deskripsi<textarea {...register("description")} placeholder="Mengapa tujuan ini penting bagimu?"/></label>
      <div className="form-row">
        <label>Area kehidupan<select {...register("areaId")}>{areas.filter(a=>a.isActive!==false).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Tipe tujuan<select {...register("type")}><option value="numeric">Target terukur</option><option value="habit">Kebiasaan berulang</option><option value="milestone">Milestone / proyek</option><option value="qualitative">Tujuan kualitatif</option></select></label>
      </div>
      <label>Ukuran keberhasilan<input {...register("success")} placeholder="Apa yang membuat resolusi ini selesai?"/>{errors.success&&<small className="form-error">{errors.success.message}</small>}</label>
      <div className="form-row">
        <label>{goalType==="qualitative"?"Target (opsional)":"Nilai target"}<input type="number" min="1" {...register("target")} placeholder="24"/>{errors.target&&<small className="form-error">{errors.target.message}</small>}</label>
        <label>Satuan<input {...register("unit")} placeholder="buku, kali, Rp"/></label>
      </div>
      <div className="form-row">
        <label>Tenggat<input type="date" {...register("due")}/></label>
        <label>Prioritas<select {...register("priority")}><option value="high">Tinggi</option><option value="medium">Sedang</option><option value="low">Rendah</option></select></label>
      </div>
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Batal</button><button type="submit" className="button primary">Simpan resolusi</button></div>
    </form>
  </Modal>
}

function ResolutionDetail({resolution:r,updateResolution,onClose,onProgress,onEdit}){const [stepText,setStepText]=useState("");const toggle=s=>updateResolution(r.id,{steps:r.steps.map(x=>x.id===s.id?{...x,done:!x.done}:x)});const addStep=e=>{e.preventDefault();if(!stepText.trim())return;updateResolution(r.id,{steps:[...r.steps,{id:`s${Date.now()}`,title:stepText,done:false}]});setStepText("")};return <Modal title={r.title} subtitle={`${areaById(r.areaId)?.name} · ${statusLabels[r.status]}`} onClose={onClose} wide><div className="detail-summary"><div><p>Ukuran keberhasilan</p><strong>{r.success}</strong></div><div className="detail-progress"><strong>{pct(r)}%</strong><div className="progress-track"><i style={{width:`${pct(r)}%`}}/></div><small>{formatValue(r,r.current)} dari {formatValue(r,r.target)}</small></div></div><div className="detail-actions"><button className="button primary" onClick={onProgress}><TrendingUp size={17}/> Catat progres</button><button className="button secondary" onClick={onEdit}>Ubah resolusi</button><select value={r.status} onChange={e=>updateResolution(r.id,{status:e.target.value})}><option value="draft">Draf</option><option value="active">Aktif</option><option value="paused">Ditunda</option><option value="achieved">Tercapai</option><option value="cancelled">Dibatalkan</option></select></div><div className="detail-grid"><section><h3>Langkah pendukung</h3><div className="step-list">{r.steps.map(s=><button key={s.id} className={`step-row ${s.done?"done":""}`} onClick={()=>toggle(s)}>{s.done?<CheckCircle2 size={19}/>:<Circle size={19}/>}<span>{s.title}</span></button>)}</div><form className="add-step" onSubmit={addStep}><input value={stepText} onChange={e=>setStepText(e.target.value)} placeholder="Tambahkan langkah kecil..."/><button type="submit" className="button ghost"><Plus size={18}/></button></form></section><section><h3>Informasi</h3><dl className="info-list"><div><dt>Prioritas</dt><dd>{priorityLabels[r.priority]}</dd></div><div><dt>Tenggat</dt><dd>{new Date(r.due).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</dd></div><div><dt>Tipe tujuan</dt><dd>{({numeric:"Target terukur",habit:"Kebiasaan",milestone:"Milestone",qualitative:"Kualitatif"})[r.type]}</dd></div></dl></section></div></Modal>}

function ProgressModal({resolution:r,onSave,onClose}){const [value,setValue]=useState(r.current);const [note,setNote]=useState("");return <Modal title="Catat progres" subtitle={r.title} onClose={onClose}><form className="form" onSubmit={e=>{e.preventEvent?.();e.preventDefault();onSave(value,note)}}><label>Nilai terkini<input autoFocus type="number" min="0" value={value} onChange={e=>setValue(e.target.value)} /><small>{r.unit==="Rp"?"Nilai dalam rupiah":`Satuan: ${r.unit||"-"}`}</small></label><label>Catatan singkat<textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Apa yang kamu pelajari atau lakukan?"/></label><div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Batal</button><button type="submit" className="button primary">Simpan progres</button></div></form></Modal>}

function CheckIns({checkins,setCheckins,setToast}){const [form,setForm]=useState({wins:"",blockers:"",next:"",lesson:""});const [editing,setEditing]=useState(false);const save=e=>{e.preventDefault();setCheckins([{id:`c${Date.now()}`,period:"Minggu ini",date:new Date().toISOString().slice(0,10),wins:form.wins,blockers:form.blockers,next:form.next,lesson:form.lesson},...checkins]);setForm({wins:"",blockers:"",next:"",lesson:""});setEditing(false);setToast("Check-in mingguan berhasil disimpan")};return <><section className="page-heading"><div><p className="eyebrow">REFLEKSI REGULER</p><h1>Check-in & review</h1><p>Luangkan waktu untuk memahami kemajuan dan menyusun langkah berikutnya.</p></div><button className="button primary" onClick={()=>setEditing(!editing)}><Plus size={18}/>{editing?"Tutup formulir":"Check-in mingguan"}</button></section><div className="checkin-grid"><section className={`panel checkin-form ${editing?"visible":""}`}><div className="panel-heading"><div><h3>Check-in minggu ini</h3><p>Jawaban boleh kosong dan disimpan sebagai catatan pribadi.</p></div><span className="calendar-chip"><CalendarDays size={16}/> Minggu ke-53</span></div>{editing?<form className="form" onSubmit={save}><label>Apa kemajuan paling berarti minggu ini?<textarea value={form.wins} onChange={e=>setForm({...form,wins:e.target.value})} placeholder="Tuliskan satu hal yang membanggakan..." /></label><label>Apa yang menghambat?<textarea value={form.blockers} onChange={e=>setForm({...form,blockers:e.target.value})} placeholder="Hambatan, keadaan, atau prioritas lain..." /></label><label>Apa satu langkah terpenting minggu depan?<textarea value={form.next} onChange={e=>setForm({...form,next:e.target.value})} placeholder="Langkah kecil yang paling membantu..." /></label><div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setEditing(false)}>Batal</button><button type="submit" className="button primary">Simpan check-in</button></div></form>:<div className="checkin-prompt"><span className="prompt-icon"><Sparkles size={24}/></span><h3>Mulai dengan satu pertanyaan.</h3><p>Tidak perlu menjawab semuanya. Catat apa yang paling berguna untukmu saat ini.</p><button className="button primary" onClick={()=>setEditing(true)}>Mulai sekarang</button></div>}</section><section className="panel history-panel"><div className="panel-heading"><div><h3>Riwayat refleksi</h3><p>Catatan pribadi yang bisa kamu tinjau.</p></div></div>{checkins.length?checkins.map(c=><article className="checkin-entry" key={c.id}><div><span className="entry-date">{new Date(c.date).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}</span><h4>{c.period}</h4></div>{c.wins&&<p><strong>Kemajuan</strong>{c.wins}</p>}{c.blockers&&<p><strong>Hambatan</strong>{c.blockers}</p>}{c.next&&<p><strong>Langkah berikutnya</strong>{c.next}</p>}</article>):<EmptyState icon={CheckCircle2} title="Belum ada check-in" text="Simpan check-in mingguan pertama untuk mulai melihat riwayat refleksi." action="Mulai check-in" onAction={()=>setEditing(true)}/>}</section></div></>}

function Areas({areas,resolutions,setAreas,setToast}) {
  const [newArea,setNewArea]=useState("");
  const [selectedIcon,setSelectedIcon]=useState("✨");
  const [editingArea,setEditingArea]=useState(null);
  const [editName,setEditName]=useState("");
  const [editIcon,setEditIcon]=useState("✨");
  const iconOptions=["✨","🌱","🎯","💪","🧠","❤️","💼","💰","📚","🏠","🎨","🎵","🌍","☕","✈️","👥"];
  const add=e=>{
    e.preventDefault();
    if(!newArea.trim())return;
    setAreas([...areas,{id:`a${Date.now()}`,name:newArea.trim(),icon:selectedIcon,color:"#fef7d6",isActive:true}]);
    setNewArea("");
    setSelectedIcon("✨");
    setToast("Area kehidupan baru berhasil ditambahkan");
  };
  const startEdit=area=>{
    setEditingArea(area);
    setEditName(area.name);
    setEditIcon(area.icon);
  };
  const saveEdit=e=>{
    e.preventDefault();
    if(!editName.trim())return;
    setAreas(prev=>(prev||areas).map(a=>a.id===editingArea.id?{...a,name:editName.trim(),icon:editIcon}:a));
    setEditingArea(null);
    setToast("Area kehidupan berhasil diperbarui");
  };
  const deleteArea=area=>{
    const used=resolutions.some(r=>r.areaId===area.id);
    const message=used?"Area ini masih digunakan resolusi. Hapus area dan pertahankan resolusi sebagai arsip?":"Hapus area kehidupan ini? Tindakan ini tidak dapat dibatalkan.";
    if(!confirm(message))return;
    setAreas(prev=>(prev||areas).filter(a=>a.id!==area.id));
    setToast(used?"Area dihapus; resolusi terkait tetap tersimpan":"Area kehidupan berhasil dihapus");
  };
  return <>
    <section className="page-heading"><div><p className="eyebrow">HIDUP YANG SEIMBANG</p><h1>Area kehidupan</h1><p>Kelola kategori yang ingin kamu beri perhatian.</p></div></section>
    <div className="areas-grid">{areas.map(a=>{const count=resolutions.filter(r=>r.areaId===a.id).length;const isDefault=["health","mental","career","finance","learning","family","growth"].includes(a.id);return <article className="area-card" key={a.id}><span className="area-icon large" style={{background:a.color}}>{a.icon}</span><div><h3>{a.name}</h3><p>{count} resolusi{isDefault&&" · Area bawaan"}</p></div>{isDefault?<span className="default-area-label">Bawaan</span>:<div className="area-card-actions"><button className="icon-button" onClick={()=>startEdit(a)} aria-label={`Edit ${a.name}`}><span aria-hidden="true">✎</span></button><button className="icon-button delete" onClick={()=>deleteArea(a)} aria-label={`Hapus ${a.name}`}><Trash2 size={16}/></button></div>}<button className="icon-button" onClick={()=>setAreas(areas.map(x=>x.id===a.id?{...x,isActive:x.isActive===false}:x))} aria-label={a.isActive===false?"Aktifkan":"Nonaktifkan"}><span className={`toggle ${a.isActive!==false?"on":""}`}><i/></span></button></article>})}</div>
    {editingArea&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setEditingArea(null)}><section className="modal" role="dialog" aria-modal="true"><div className="modal-header"><div><h2>Edit area kehidupan</h2><p>Ubah nama atau ikon area buatan pengguna.</p></div><button className="icon-button" onClick={()=>setEditingArea(null)} aria-label="Tutup"><X size={20}/></button></div><form className="form" onSubmit={saveEdit}><label>Nama area<input autoFocus value={editName} onChange={e=>setEditName(e.target.value)} /></label><fieldset className="icon-picker"><legend>Pilih ikon</legend><div className="icon-options">{iconOptions.map(icon=><button type="button" key={icon} className={editIcon===icon?"selected":""} onClick={()=>setEditIcon(icon)} aria-label={`Pilih ikon ${icon}`} aria-pressed={editIcon===icon}>{icon}</button>)}</div></fieldset><div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setEditingArea(null)}>Batal</button><button type="submit" className="button primary">Simpan perubahan</button></div></form></section></div>}
    <form className="add-area panel" onSubmit={add}>
      <div className="add-area-heading"><h3>Tambah area baru</h3><p>Buat kategori yang sesuai dengan hidupmu.</p></div>
      <div className="add-area-fields">
        <div className="inline-form"><label htmlFor="new-area-name">Nama area</label><input id="new-area-name" value={newArea} onChange={e=>setNewArea(e.target.value)} placeholder="Contoh: Kreativitas" /></div>
        <fieldset className="icon-picker"><legend>Pilih ikon</legend><div className="icon-options">{iconOptions.map(icon=><button type="button" key={icon} className={selectedIcon===icon?"selected":""} onClick={()=>setSelectedIcon(icon)} aria-label={`Pilih ikon ${icon}`} aria-pressed={selectedIcon===icon}>{icon}</button>)}</div></fieldset>
      </div>
      <button className="button primary" type="submit"><Plus size={17}/> Tambah area</button>
    </form>
  </>
}

function Notifications({notifications,setNotifications,profile,navigate,setToast}) {
  const [filter,setFilter]=useState("all");
  const [search,setSearch]=useState("");
  const items=notifications.filter(n=>(filter==="all"||(filter==="unread"&&!n.read)||(filter==="read"&&n.read))&&`${n.title} ${n.message}`.toLowerCase().includes(search.toLowerCase()));
  const markRead=id=>setNotifications(prev=>(prev||[]).map(n=>n.id===id?{...n,read:true}:n));
  const markAll=()=>{setNotifications(prev=>(prev||[]).map(n=>({...n,read:true})));setToast("Semua notifikasi ditandai dibaca")};
  const remove=id=>setNotifications(prev=>(prev||[]).filter(n=>n.id!==id));
  const unread=notifications.filter(n=>!n.read).length;
  const remindersEnabled=profile.reminders;
  return <>
    <section className="page-heading"><div><p className="eyebrow">PUSAT AKTIVITAS</p><h1>Notifikasi</h1><p>Pantau pengingat check-in, progres, dan aktivitas rencana pribadimu.</p></div>{unread>0&&<button className="button secondary" onClick={markAll}><Check size={17}/> Tandai semua dibaca</button>}</section>
    <div className="notification-summary">
      <div><span className="notification-summary-icon"><Bell size={20}/></span><div><strong>{unread} belum dibaca</strong><small>{remindersEnabled?"Pengingat aktif":"Pengingat dinonaktifkan"}</small></div></div>
      <button className="link-button" onClick={()=>navigate("settings")}>Atur pengingat <ArrowRight size={15}/></button>
    </div>
    <section className="toolbar notification-toolbar">
      <div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari notifikasi..." /></div>
      <div className="notification-filters">{[["all","Semua"],["unread","Belum dibaca"],["read","Sudah dibaca"]].map(([value,label])=><button key={value} className={filter===value?"active":""} onClick={()=>setFilter(value)}>{label}</button>)}</div>
    </section>
    <section className="panel notification-list">
      {items.length?items.map(n=><article className={`notification-item ${n.read?"read":""}`} key={n.id}>
        <span className={`notification-item-icon ${n.type||"reminder"}`}>{n.type==="progress"?<TrendingUp size={19}/>:n.type==="review"?<CheckCircle2 size={19}/>:<Bell size={19}/>}</span>
        <div className="notification-item-copy"><div><h3>{n.title}</h3>{!n.read&&<span className="unread-dot" aria-label="Belum dibaca"/>}</div><p>{n.message}</p><small>{new Date(n.date).toLocaleDateString("id-ID",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}</small></div>
        <div className="notification-item-actions">{!n.read&&<button className="icon-button" onClick={()=>markRead(n.id)} aria-label={`Tandai ${n.title} dibaca`}><Check size={18}/></button>}<button className="icon-button" onClick={()=>remove(n.id)} aria-label={`Hapus ${n.title}`}><Trash2 size={17}/></button></div>
      </article>):<EmptyState icon={Bell} title={search?"Notifikasi tidak ditemukan":"Tidak ada notifikasi"} text={filter==="unread"?"Semua notifikasi sudah dibaca.":"Notifikasi baru akan muncul di sini."} action="Kembali ke ringkasan" onAction={()=>navigate("dashboard")}/>}
    </section>
  </>
}

function SettingsPage({profile,setProfile,exportData,setToast,installPrompt,installApp,isInstalled}) {
  const [draft,setDraft]=useState(profile);
  const locale=draft.locale||"id";
  const save=e=>{e.preventDefault();setProfile(draft);setToast(draft.locale==="id"?"Pengaturan berhasil disimpan":"Settings saved")};
  const initials=draft.name.trim()?draft.name.trim().split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase(): "AN";
  return <>
    <section className="page-heading"><div><p className="eyebrow">{locale==="id"?"PENGATURAN PRIBADI":"PERSONAL SETTINGS"}</p><h1>{t(locale,"profile")}</h1><p>{t(locale,"profileDesc")}</p></div></section>
    <div className="settings-grid">
      <form className="panel settings-panel" onSubmit={save}>
        <div className="panel-heading"><div><h3>Profil & preferensi</h3><p>Informasi ini digunakan pada ruang pribadi milikmu.</p></div></div>
        <div className="profile-large"><span className="avatar">{initials}</span><div><strong>{draft.name||"Nama belum diisi"}</strong><small>{draft.email||"Email belum diisi"}</small></div></div>
        <div className="settings-field">
          <label htmlFor="settings-name">Nama tampilan</label>
          <input id="settings-name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Contoh: Rani Pratama" />
          <small>Nama yang ditampilkan pada sidebar dan ringkasan.</small>
        </div>
        <div className="settings-field">
          <label htmlFor="settings-email">Alamat email</label>
          <input id="settings-email" type="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})} placeholder="nama@email.com" />
          <small>Digunakan sebagai identitas akun pada aplikasi.</small>
        </div>
        <div className="form-row">
          <div className="settings-field"><label htmlFor="settings-timezone">Zona waktu</label><select id="settings-timezone" value={draft.timezone} onChange={e=>setDraft({...draft,timezone:e.target.value})}><option>Asia/Jakarta</option><option>Asia/Makassar</option><option>Asia/Jayapura</option></select><small>Menentukan jadwal pengingat.</small></div>
          <div className="settings-field"><label htmlFor="settings-language">{t(locale,"language")}</label><select id="settings-language" value={locale} onChange={e=>setDraft({...draft,locale:e.target.value})}><option value="id">Bahasa Indonesia</option><option value="en">English</option></select><small>{t(locale,"languageHelp")}</small></div>
        </div>
        <div className="setting-toggle"><div><strong>Pengingat mingguan</strong><p>Munculkan pengingat untuk check-in dan tindakan rutin.</p></div><button type="button" aria-label="Aktifkan pengingat" aria-pressed={draft.reminders} className={`toggle ${draft.reminders?"on":""}`} onClick={()=>setDraft({...draft,reminders:!draft.reminders})}><i/></button></div>
        <div className="modal-actions"><button type="submit" className="button primary">{t(locale,"save")}</button></div>
      </form>
      <section className="panel settings-panel">
        <div className="panel-heading"><div><h3>Data & privasi</h3><p>Kamu memiliki kendali penuh atas data pribadimu.</p></div></div>
        <div className="settings-data-section pwa-section"><h4>Aplikasi PWA</h4><p>{isInstalled?"Anrestra sudah terpasang sebagai aplikasi.":"Pasang Anrestra untuk akses cepat dan pengalaman seperti aplikasi."}</p>{!isInstalled&&<button className="button primary" onClick={installApp}><Download size={17}/> Pasang aplikasi</button>}{isInstalled&&<span className="installed-label"><CheckCircle2 size={16}/> Aplikasi terpasang</span>}</div>
        <div className="privacy-copy"><p>Data disimpan secara lokal pada browser ini untuk kebutuhan demo. Resolusi, progres, dan catatan check-in tidak dibagikan ke pengguna lain.</p></div>
        <div className="settings-data-section"><h4>Ekspor data</h4><p>Unduh salinan resolusi, progres, area, dan check-in milikmu.</p><div className="export-actions"><button className="button secondary" onClick={()=>exportData("json")}><Download size={17}/> Ekspor JSON</button><button className="button secondary" onClick={()=>exportData("csv")}><Download size={17}/> Ekspor CSV</button></div></div>
        <div className="danger-box"><div><strong>Hapus semua data</strong><p>Tindakan ini menghapus resolusi, check-in, dan pengaturan dari browser secara permanen.</p></div><button className="button danger" onClick={()=>{if(confirm("Hapus semua data lokal? Tindakan ini tidak dapat dibatalkan.")){localStorage.clear();location.reload()}}}><Trash2 size={16}/> Hapus data</button></div>
      </section>
    </div>
  </>
}

function Modal({title,subtitle,onClose,children,wide}){useEffect(()=>{const onKey=e=>e.key==="Escape"&&onClose();document.addEventListener("keydown",onKey);document.body.style.overflow="hidden";return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow=""}},[onClose]);return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className={`modal ${wide?"wide":""}`} role="dialog" aria-modal="true"><div className="modal-header"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Tutup"><X size={20}/></button></div>{children}</section></div>}

const profileSetupSchema=z.object({
  name:z.string().trim().min(2,"Nama minimal 2 karakter."),
  email:z.string().trim().email("Masukkan alamat email yang valid."),
  timezone:z.string().min(1,"Pilih zona waktu."),
  reminders:z.boolean()
});

function ProfileSetupWizard({areas,initialProfile,initialYear,onComplete}) {
  const [step,setStep]=useState(1);
  const [year,setYear]=useState(initialYear);
  const [areaIds,setAreaIds]=useState(areas.filter(a=>a.isActive!==false).slice(0,4).map(a=>a.id));
  const [areaError,setAreaError]=useState("");
  const {register,handleSubmit,trigger,formState:{errors}}=useForm({
    resolver:zodResolver(profileSetupSchema),
    defaultValues:{
      name:initialProfile.name||"",
      email:initialProfile.email||"",
      timezone:initialProfile.timezone||"Asia/Jakarta",
      reminders:true
    }
  });
  const next=async()=>{if(step===1&&!(await trigger(["name","email","timezone"])))return;setStep(s=>s+1)};
  const toggleArea=id=>{setAreaIds(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);setAreaError("")};
  const finish=profile=>{if(!areaIds.length){setAreaError("Pilih minimal satu area kehidupan.");return}onComplete({profile,year,areaIds})};
  return <div className="setup-backdrop">
    <section className="setup-wizard" role="dialog" aria-modal="true" aria-label="Setup profil pertama kali">
      <div className="setup-aside">
        <div className="brand"><span className="brand-mark"><Target size={22}/></span><span>ANRESTRA</span></div>
        <div className="setup-aside-copy">
          <span className="setup-kicker">PERENCANAAN TAHUNAN</span>
          <h2>Mulai dari apa yang paling penting bagimu.</h2>
          <p>Bangun resolusi yang realistis, lalu lakukan satu langkah kecil setiap minggu.</p>
        </div>
        <div className="setup-decoration"><i/><i/><i/></div>
      </div>
      <div className="setup-main">
        <div className="setup-top"><span>LANGKAH {step} DARI 3</span><button type="button" className="link-button" onClick={()=>onComplete({profile:initialProfile,year,areaIds:areas.filter(a=>a.isActive!==false).map(a=>a.id)})}>Lewati sementara</button></div>
        <div className="setup-progress"><i style={{width:`${step/3*100}%`}}/></div>
        {step===1&&<form className="setup-form" onSubmit={handleSubmit(()=>setStep(2))}>
          <span className="setup-icon"><Sparkles size={22}/></span>
          <h1>Kenalan dulu, yuk.</h1><p>Informasi ini hanya digunakan untuk ruang pribadi milikmu.</p>
          <label>Nama tampilan<input autoFocus {...register("name")} placeholder="Nama yang ingin ditampilkan"/>{errors.name&&<small className="form-error">{errors.name.message}</small>}</label>
          <label>Alamat email<input type="email" {...register("email")} placeholder="nama@email.com"/>{errors.email&&<small className="form-error">{errors.email.message}</small>}</label>
          <label>Zona waktu<select {...register("timezone")}><option>Asia/Jakarta</option><option>Asia/Makassar</option><option>Asia/Jayapura</option></select></label>
          <div className="setup-actions"><span>Langkah berikutnya: tahun & prioritas</span><button type="submit" className="button primary">Lanjut <ArrowRight size={17}/></button></div>
        </form>}
        {step===2&&<div className="setup-form">
          <span className="setup-icon"><CalendarDays size={22}/></span>
          <h1>Pilih tahun rencanamu.</h1><p>Resolusi dapat disesuaikan kapan saja selama tahun berjalan.</p>
          <div className="year-options">{availableYears.slice(0,5).map(y=><button key={y} type="button" className={`year-option ${year===y?"selected":""}`} onClick={()=>setYear(y)}><span>{y}</span><small>{Number(y)===currentYear?"Tahun berjalan":"Rencana tahunan"}</small>{year===y&&<CheckCircle2 size={19}/>}</button>)}</div>
          <div className="setup-actions"><button type="button" className="button secondary" onClick={()=>setStep(1)}><ArrowLeft size={17}/> Kembali</button><button type="button" className="button primary" onClick={()=>setStep(3)}>Lanjut <ArrowRight size={17}/></button></div>
        </div>}
        {step===3&&<form className="setup-form" onSubmit={handleSubmit(finish)}>
          <span className="setup-icon"><Leaf size={22}/></span>
          <h1>Area apa yang ingin difokuskan?</h1><p>Pilih beberapa. Kamu tetap bisa mengubahnya nanti.</p>
          <div className="area-options">{areas.map(a=><button type="button" key={a.id} className={`area-option ${areaIds.includes(a.id)?"selected":""}`} onClick={()=>toggleArea(a.id)}><span style={{background:a.color}}>{a.icon}</span><strong>{a.name}</strong>{areaIds.includes(a.id)&&<Check size={17}/>}</button>)}</div>
          {areaError&&<p className="form-error">{areaError}</p>}
          <div className="setup-actions"><button type="button" className="button secondary" onClick={()=>setStep(2)}><ArrowLeft size={17}/> Kembali</button><button type="submit" className="button primary">Mulai rencanakan <ArrowRight size={17}/></button></div>
        </form>}
      </div>
    </section>
  </div>
}

function EmptyState({icon:Icon,title,text,action,onAction}){return <div className="empty-state"><span><Icon size={28}/></span><h3>{title}</h3><p>{text}</p><button className="button primary" onClick={onAction}>{action}</button></div>}

createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>
);
