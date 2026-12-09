import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ASSET_BUCKET } from './supabase-config.js';
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const $=s=>document.querySelector(s);
const loginView=$('#loginView'),recoveryView=$('#recoveryView'),appView=$('#appView'),loginMessage=$('#loginMessage');
const pageLoadingCover=$('#pageLoadingCover');
let pageLoadingCoverDismissed=false;
function hidePageLoadingCover(){if(pageLoadingCoverDismissed)return;pageLoadingCoverDismissed=true;pageLoadingCover?.classList.add('is-hidden')}

const ADMIN_REDIRECT_URL='https://soriteh.github.io/imbsgroup/admin.html';

/* Horloge et date de la barre supérieure — fuseau de Conakry */
function updateAdminClock(){
 const now=new Date();
 const time=$('#adminClockTime'),date=$('#adminClockDate');
 if(time)time.textContent=new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Conakry',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(now);
 if(date)date.textContent=new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Conakry',weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(now);
}
updateAdminClock();setInterval(updateAdminClock,1000);

let currentAdminRole='';
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.remove('hidden-view');setTimeout(()=>t.classList.add('hidden-view'),3500)}
function slugify(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
async function requireAdmin(session){const {data,error}=await db.from('imbs_admins').select('role,active').eq('user_id',session.user.id).maybeSingle();if(error||!data||!data.active){await db.auth.signOut();throw new Error('Ce compte ne dispose pas des droits administrateur.')}return data}
async function showApp(session){if(session.user?.user_metadata?.must_change_password){showPasswordSetup('forced');return}const admin=await requireAdmin(session);currentAdminRole=admin.role||'';$('#usersNav')?.classList.remove('hidden');$('#aiFloatingButton')?.classList.add('is-visible');loginView.classList.add('hidden-view');appView.classList.remove('hidden-view');$('#adminEmail').textContent=session.user.email;$('#settingsEmail').textContent=session.user.email;const roleLabels={super_admin:'Super administrateur',owner:'Propriétaire',admin:'Administrateur',editor:'Éditeur'};$('#settingsRole').textContent=roleLabels[admin.role]||admin.role||'Administrateur';lucide.createIcons();const savedView=location.hash.replace(/^#/,'');const allowedViews=['overview','quotes','projects','content','settings','profile','articles','categories','logs','users','ai-assistant'];if(allowedViews.includes(savedView))navigate(savedView);hidePageLoadingCover();const welcomeName=session.user.user_metadata?.full_name||session.user.user_metadata?.name||session.user.email?.split('@')[0]||'Administrateur';toast('Bienvenue, '+welcomeName+' 👋 Votre espace d’administration IMBS GROUP est prêt.');loadAdminProfile(session.user,admin.role).catch(e=>console.warn('Chargement du profil:',e));refreshAll().catch(e=>console.error('Chargement du tableau de bord:',e))}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,email=String(form.elements.email.value||'').trim().toLowerCase(),password=form.elements.password.value,button=form.querySelector('button[type="submit"]');loginMessage.classList.remove('text-red-600');loginMessage.classList.add('text-slate-600');if(!email||!password){loginMessage.textContent='Renseignez votre adresse e-mail et votre mot de passe.';return}button.disabled=true;button.textContent='Connexion…';loginMessage.textContent='Vérification des identifiants…';try{const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;if(!data.session)throw new Error('Aucune session n’a été créée. Réessayez.');loginMessage.textContent='Identifiants acceptés. Ouverture de votre espace…';}catch(error){console.error('Erreur de connexion IMBS:',error);loginMessage.classList.remove('text-slate-600');loginMessage.classList.add('text-red-600');loginMessage.textContent='Connexion impossible : '+(error.message||'erreur inconnue')+'. Vérifiez l’adresse e-mail et le mot de passe. Si le mot de passe est inconnu, contactez le super administrateur pour demander une réinitialisation.';}finally{button.disabled=false;button.textContent='Se connecter';}});
let forcedPasswordChange=false;
function showPasswordSetup(mode){forcedPasswordChange=mode==='forced';loginView.classList.add('hidden-view');appView.classList.add('hidden-view');recoveryView.classList.remove('hidden-view');const title=recoveryView.querySelector('h1');if(title)title.textContent=mode==='invite'?'Activer mon compte':mode==='forced'?'Changement obligatoire du mot de passe':'Réinitialiser le mot de passe';const help=$('#recoveryHelp');if(help)help.textContent=mode==='forced'?'Vous devez choisir un nouveau mot de passe avant d’accéder à l’administration.':'Choisissez un mot de passe personnel et sécurisé pour votre compte.';hidePageLoadingCover()}
$('#recoveryForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,password=f.elements.password.value,confirmation=f.elements.confirmPassword.value,msg=$('#recoveryMessage');if(password.length<12){msg.textContent='Le mot de passe doit contenir au moins 12 caractères.';return}if(password!==confirmation){msg.textContent='Les deux mots de passe ne correspondent pas.';return}const button=f.querySelector('button[type="submit"]');button.disabled=true;msg.textContent='Mise à jour du mot de passe…';try{const {data:{user}}=await db.auth.getUser();if(!user)throw new Error('Lien invalide ou session expirée. Demandez une nouvelle invitation à l’administrateur.');const metadata={...(user.user_metadata||{})};const isInvite=window.location.hash.includes('type=invite');if(!isInvite)metadata.must_change_password=false;const {error}=await db.auth.updateUser({password,user_metadata:metadata});if(error)throw error;await db.auth.signOut();history.replaceState(null,'',location.pathname+location.search);f.reset();forcedPasswordChange=false;recoveryView.classList.add('hidden-view');loginView.classList.remove('hidden-view');loginMessage.textContent=isInvite?'Mot de passe initial enregistré. Connectez-vous : un changement obligatoire vous sera demandé à votre première connexion.':'Mot de passe mis à jour. Vous pouvez vous connecter.';}catch(error){msg.textContent='Échec de la mise à jour : '+(error.message||'erreur inconnue')}finally{button.disabled=false}});
async function logout(){await db.auth.signOut();$('#aiFloatingButton')?.classList.remove('is-visible');appView.classList.add('hidden-view');loginView.classList.remove('hidden-view')}
$('#logoutBtn').onclick=logout;$('#settingsLogout').onclick=logout;
let activeAdminUserId=null;let adminSessionLoading=false;
db.auth.onAuthStateChange((event,session)=>{
 if(event==='INITIAL_SESSION'&&!session){hidePageLoadingCover();return}

 if(event==='PASSWORD_RECOVERY'&&session){showPasswordSetup(window.location.hash.includes('type=invite')?'invite':'recovery');return}
 if(event==='SIGNED_OUT'){activeAdminUserId=null;adminSessionLoading=false;$('#aiFloatingButton')?.classList.remove('is-visible');appView.classList.add('hidden-view');loginView.classList.remove('hidden-view');hidePageLoadingCover();return}
 if(!session)return;
 if(session.user?.user_metadata?.must_change_password){activeAdminUserId=null;adminSessionLoading=false;showPasswordSetup('forced');return}
 const userId=session.user.id;
 if(activeAdminUserId===userId||adminSessionLoading)return;
 adminSessionLoading=true;
 activeAdminUserId=userId;
 // Verrouiller immédiatement l'initialisation évite qu'un second événement auth
 // ne relance l'ouverture de l'espace et ne réaffiche l'écran de chargement.
 queueMicrotask(async()=>{
  try{await showApp(session)}
  catch(e){if(activeAdminUserId===userId)activeAdminUserId=null;loginMessage.textContent=e.message;hidePageLoadingCover()}
  finally{adminSessionLoading=false}
 });
});
$('#aiFloatingButton')?.addEventListener('click',()=>navigate('ai-assistant'));
function navigate(view){const target=$('#view-'+view);if(!target)return;document.querySelectorAll('[id^="view-"]').forEach(el=>el.classList.add('hidden-view'));target.classList.remove('hidden-view');document.querySelectorAll('.navitem').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#pageTitle').textContent=({overview:"Vue d'ensemble",quotes:'Demandes de devis',projects:'Réalisations',content:'Contenus du site',settings:'Paramètres',users:'Utilisateurs',profile:'Mon profil',articles:'Actualités',categories:'Catégories',logs:'Journal d’activité','ai-assistant':'Assistant IA'})[view]||view;if(location.hash!=='#'+view)history.replaceState(null,'','#'+view)}
document.addEventListener('click',e=>{const b=e.target.closest('.navitem');if(b&&b.dataset.view)navigate(b.dataset.view)});document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>navigate(b.dataset.goto));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let quoteRows=[];
const quoteStatusLabels={new:'Nouvelle',in_review:'En étude',quoted:'Devis envoyé',won:'Gagnée',closed:'Clôturée'};
function renderQuotes(){
 const search=($('#quoteSearch')?.value||'').trim().toLocaleLowerCase('fr');
 const status=$('#quoteStatusFilter')?.value||'all';
 const rows=quoteRows.filter(q=>{
  const hay=[q.full_name,q.email,q.phone,q.service,q.message].join(' ').toLocaleLowerCase('fr');
  return (!search||hay.includes(search))&&(status==='all'||q.status===status);
 });
 const counts={total:quoteRows.length,new:0,progress:0,won:0,closed:0};
 quoteRows.forEach(q=>{if(q.status==='new')counts.new++;else if(['in_review','quoted'].includes(q.status))counts.progress++;else if(q.status==='won')counts.won++;else if(q.status==='closed')counts.closed++});
 const set=(id,v)=>{const el=$('#'+id);if(el)el.textContent=v};
 set('quoteCountTotal',counts.total);set('quoteCountNew',counts.new);set('quoteCountProgress',counts.progress);set('quoteCountWon',counts.won);set('quoteCountClosed',counts.closed);
 set('quoteResultsCount',rows.length+' résultat(s) affiché(s) sur '+quoteRows.length+' demande(s) chargée(s)');
 const box=$('#quotesTable');if(!box)return;
 box.innerHTML=rows.length?'<table class="w-full text-left"><thead><tr><th>Client & coordonnées</th><th>Service demandé</th><th>Message</th><th>Réception</th><th>Statut</th><th>Fiche</th><th>Notes internes</th></tr></thead><tbody>'+rows.map(q=>'<tr><td><span class="quote-client-name">'+esc(q.full_name||'Client non renseigné')+'</span><span class="quote-client-contact">'+esc(q.email||'—')+'<br>'+esc(q.phone||'—')+'</span></td><td><span class="quote-service-tag">'+esc(q.service||'Non précisé')+'</span></td><td><span class="quote-message-preview" title="'+esc(q.message||'')+'">'+esc(q.message||'Aucun message')+'</span></td><td class="whitespace-nowrap">'+(q.created_at?new Date(q.created_at).toLocaleString('fr-FR'):'—')+'</td><td><select class="field quote-status" data-id="'+esc(q.id)+'">'+Object.entries(quoteStatusLabels).map(([v,l])=>'<option value="'+v+'" '+(q.status===v?'selected':'')+'>'+l+'</option>').join('')+'</select></td><td><button class="quote-detail-btn" type="button" data-quote-detail="'+esc(q.id)+'">Voir la fiche</button></td><td><button class="quote-detail-btn quote-note" type="button" data-id="'+esc(q.id)+'">Ajouter une note</button></td></tr>').join('')+'</tbody></table>':'<div class="quote-empty">Aucune demande ne correspond à votre recherche.</div>';
}
async function loadQuotes(){
 const box=$('#quotesTable');if(box)box.innerHTML='<p class="text-slate-400 p-5 text-sm">Chargement des demandes…</p>';
 const {data,error}=await db.from('quote_requests').select('*').order('created_at',{ascending:false}).limit(200);
 if(error){if(box)box.textContent=error.message;toast('Chargement des demandes impossible');return []}
 quoteRows=data||[];renderQuotes();return quoteRows;
}
$('#quoteSearch')?.addEventListener('input',renderQuotes);
$('#quoteStatusFilter')?.addEventListener('change',renderQuotes);
$('#quotesTable')?.addEventListener('change',async e=>{
 const s=e.target.closest('.quote-status');if(!s)return;
 const previous=quoteRows.find(q=>String(q.id)===s.dataset.id)?.status;
 s.disabled=true;
 const {error}=await db.from('quote_requests').update({status:s.value,updated_at:new Date().toISOString()}).eq('id',s.dataset.id);
 if(error){toast(error.message);s.value=previous||'new';s.disabled=false;return}
 const q=quoteRows.find(x=>String(x.id)===s.dataset.id);if(q)q.status=s.value;
 toast('Statut mis à jour');renderQuotes();refreshOverview();
});
$('#quotesTable')?.addEventListener('click',e=>{
 const b=e.target.closest('[data-quote-detail]');if(!b)return;
 const q=quoteRows.find(x=>String(x.id)===b.dataset.quoteDetail);if(!q)return;
 const item=(label,value)=>'<div class="quote-detail-item"><small>'+label+'</small><strong>'+esc(value||'—')+'</strong></div>';
 $('#quoteDetailContent').innerHTML='<div class="quote-detail-grid">'+item('Nom du client',q.full_name)+item('Adresse e-mail',q.email)+item('Téléphone',q.phone)+item('Service demandé',q.service)+item('Date de réception',q.created_at?new Date(q.created_at).toLocaleString('fr-FR'):'—')+item('Statut actuel',quoteStatusLabels[q.status]||q.status)+'</div><div class="quote-detail-message"><small>Message du client</small><p>'+esc(q.message||'Aucun message fourni.')+'</p></div>';
 $('#quoteDetailModal').classList.remove('hidden-view');
});
document.querySelectorAll('[data-close-quote]').forEach(b=>b.addEventListener('click',()=>$('#quoteDetailModal')?.classList.add('hidden-view')));
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#quoteDetailModal')?.classList.add('hidden-view')});
$('#quoteExport')?.addEventListener('click',()=>{
 const rows=quoteRows.filter(q=>{const s=($('#quoteSearch')?.value||'').trim().toLocaleLowerCase('fr'),st=$('#quoteStatusFilter')?.value||'all';return (!s||[q.full_name,q.email,q.phone,q.service,q.message].join(' ').toLocaleLowerCase('fr').includes(s))&&(st==='all'||q.status===st)});
 const fields=['Date','Client','E-mail','Téléphone','Service','Message','Statut'];
 const csv=[fields,...rows.map(q=>[q.created_at?new Date(q.created_at).toLocaleString('fr-FR'):'',q.full_name,q.email,q.phone,q.service,q.message,quoteStatusLabels[q.status]||q.status])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
 const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='imbs-demandes-de-devis.csv';a.click();URL.revokeObjectURL(url);
});

async function refreshOverview(){
 const set=(id,value)=>{const el=$('#'+id);if(el)el.textContent=value};
 const since=new Date();since.setDate(since.getDate()-6);since.setHours(0,0,0,0);
 const sinceIso=since.toISOString();
 const [total,newOnes,progress,won,closed,projects,articles,week,weekTotal,recent]=await Promise.all([
  db.from('quote_requests').select('id',{count:'exact',head:true}),
  db.from('quote_requests').select('id',{count:'exact',head:true}).eq('status','new'),
  db.from('quote_requests').select('id',{count:'exact',head:true}).in('status',['in_review','quoted']),
  db.from('quote_requests').select('id',{count:'exact',head:true}).eq('status','won'),
  db.from('quote_requests').select('id',{count:'exact',head:true}).eq('status','closed'),
  db.from('site_projects').select('id',{count:'exact',head:true}).eq('published',true),
  db.from('articles').select('id',{count:'exact',head:true}).eq('status','published'),
  db.from('quote_requests').select('created_at').gte('created_at',sinceIso).order('created_at',{ascending:true}).limit(1000),
  db.from('quote_requests').select('id',{count:'exact',head:true}).gte('created_at',sinceIso),
  db.from('quote_requests').select('full_name,service,status,created_at').order('created_at',{ascending:false}).limit(5)
 ]);
 const errors=[total,newOnes,progress,won,closed,projects,articles,week,weekTotal,recent].filter(x=>x.error);
 if(errors.length)console.error('Dashboard IMBS — erreurs de chargement:',errors.map(x=>x.error));
 set('kpiTotal',total.count??'—');set('kpiNew',newOnes.count??'—');set('kpiProgress',progress.count??'—');set('kpiWon',won.count??'—');set('kpiProjects',projects.count??'—');set('kpiArticles',articles.count??'—');set('kpiClosed',closed.count??'—');set('kpiWeek',weekTotal.count??'—');
 const statuses=[
  {key:'new',label:'Nouvelles',count:newOnes.count||0,color:'#d6a84f'},
  {key:'in_review',label:'En étude',count:0,color:'#3985b8'},
  {key:'quoted',label:'Devis envoyé',count:0,color:'#124b78'},
  {key:'won',label:'Gagnées',count:won.count||0,color:'#16845b'},
  {key:'closed',label:'Clôturées',count:closed.count||0,color:'#94a3b8'}
 ];
 const [inReview,quoted]=await Promise.all([
  db.from('quote_requests').select('id',{count:'exact',head:true}).eq('status','in_review'),
  db.from('quote_requests').select('id',{count:'exact',head:true}).eq('status','quoted')
 ]);
 statuses.find(x=>x.key==='in_review').count=inReview.count||0;
 statuses.find(x=>x.key==='quoted').count=quoted.count||0;
 const statusBox=$('#dashboardStatusChart');
 if(statusBox){
  const max=Math.max(1,...statuses.map(x=>x.count));
  statusBox.innerHTML=statuses.map(x=>'<div class="space-y-2"><div class="dashboard-status-row"><span class="text-xs text-slate-600">'+x.label+'</span><div class="dashboard-status-track"><div class="dashboard-status-fill" style="width:'+Math.round(x.count/max*100)+'%;background:'+x.color+'"></div></div><b class="text-xs text-right text-slate-700">'+x.count+'</b></div></div>').join('');
 }
 const chart=$('#dashboardActivityChart');
 if(chart){
  const rows=week.data||[],days=[];
  for(let i=0;i<7;i++){const day=new Date(since);day.setDate(since.getDate()+i);const key=day.toISOString().slice(0,10);days.push({key,label:day.toLocaleDateString('fr-FR',{weekday:'short'}),count:rows.filter(x=>String(x.created_at).slice(0,10)===key).length})}
  const max=Math.max(1,...days.map(x=>x.count));
  chart.innerHTML=days.map(d=>'<div class="min-w-0 text-center"><div class="dashboard-bar-wrap"><div class="dashboard-bar" title="'+d.count+' demande(s)" style="height:'+Math.max(8,Math.round(d.count/max*100))+'%;opacity:'+(d.count?1:.25)+'"></div></div><p class="text-[11px] text-slate-500 mt-2">'+d.label+'</p><p class="text-xs font-bold text-imbs-navy">'+d.count+'</p></div>').join('');
 }
 const recentBox=$('#recentQuotes');
 if(recentBox){
  const rows=recent.data||[];
  const labels={new:'Nouvelle',in_review:'En étude',quoted:'Devis envoyé',won:'Gagnée',closed:'Clôturée'};
  recentBox.innerHTML=rows.length?'<table class="w-full text-left"><thead><tr class="border-b text-xs text-slate-400"><th class="py-2 pr-3 font-semibold">Client</th><th class="py-2 pr-3 font-semibold">Service</th><th class="py-2 pr-3 font-semibold">Statut</th><th class="py-2 font-semibold">Date</th></tr></thead><tbody>'+rows.map(q=>'<tr class="border-b last:border-0"><td class="py-3 pr-3 font-semibold text-slate-700">'+esc(q.full_name)+'</td><td class="py-3 pr-3 text-slate-600">'+esc(q.service)+'</td><td class="py-3 pr-3"><span class="status">'+(labels[q.status]||esc(q.status||'—'))+'</span></td><td class="py-3 whitespace-nowrap text-xs text-slate-500">'+new Date(q.created_at).toLocaleDateString('fr-FR')+'</td></tr>').join('')+'</tbody></table>':'<p class="text-slate-500 py-4">Aucune demande reçue pour le moment.</p>';
 }
}
let projectRows=[];
function renderProjects(){
 const search=($('#projectsSearch')?.value||'').trim().toLocaleLowerCase('fr');
 const filter=$('#projectsStatusFilter')?.value||'all';
 const rows=projectRows.filter(p=>{
  const hay=[p.title,p.category,p.description,p.location].join(' ').toLocaleLowerCase('fr');
  return (!search||hay.includes(search))&&(filter==='all'||(filter==='published'&&p.published)||(filter==='draft'&&!p.published)||(filter==='featured'&&p.featured));
 });
 const set=(id,v)=>{const el=$('#'+id);if(el)el.textContent=v};
 set('projectsTotal',projectRows.length);set('projectsPublished',projectRows.filter(p=>p.published).length);set('projectsDrafts',projectRows.filter(p=>!p.published).length);set('projectsFeatured',projectRows.filter(p=>p.featured).length);
 const box=$('#projectsList');if(!box)return;
 box.innerHTML=rows.length?rows.map(p=>'<article class="project-card"><div class="project-card-image"><img src="'+esc(p.image_url||'https://placehold.co/800x500?text=IMBS+GROUP')+'" alt="'+esc(p.title||'Réalisation IMBS GROUP')+'" loading="lazy"><div class="project-card-badges"><span class="'+(p.published?'is-published':'is-draft')+'">'+(p.published?'Publié':'Brouillon')+'</span>'+(p.featured?'<span class="is-featured">★ En avant</span>':'')+'</div></div><div class="project-card-body"><p class="project-card-category">'+esc(p.category||'Projet IMBS GROUP')+'</p><h4 class="project-card-title">'+esc(p.title)+'</h4><p class="project-card-description">'+esc(p.description||'Aucune description renseignée.')+'</p><p class="project-card-meta">⌖ '+esc(p.location||'Lieu non précisé')+'</p></div><div class="project-card-actions"><button type="button" class="edit-project" data-id="'+esc(p.id)+'">Modifier</button><button type="button" class="project-delete delete-project" data-id="'+esc(p.id)+'">Supprimer</button></div></article>').join(''):'<div class="project-empty">Aucune réalisation ne correspond à votre recherche.</div>';
 box.querySelectorAll('.edit-project').forEach(b=>b.addEventListener('click',()=>editProject(projectRows.find(p=>String(p.id)===b.dataset.id))));
 box.querySelectorAll('.delete-project').forEach(b=>b.addEventListener('click',()=>deleteProject(b.dataset.id)));
}
async function loadProjects(){
 const box=$('#projectsList');if(box)box.innerHTML='<p class="text-sm text-slate-400">Chargement des réalisations…</p>';
 const {data,error}=await db.from('site_projects').select('*').order('created_at',{ascending:false});
 if(error){if(box)box.textContent=error.message;toast('Impossible de charger les réalisations');return}
 projectRows=data||[];renderProjects();
}
function setProjectPreview(url){
 const box=$('#projectImagePreview');if(!box)return;
 box.innerHTML=url?'<img src="'+esc(url)+'" alt="Aperçu de la réalisation">':'<span>APERÇU<br>IMAGE</span>';
}
function resetProjectForm(){
 const f=$('#projectForm');if(!f)return;f.reset();f.elements.id.value='';$('#projectFormTitle').textContent='Ajouter une réalisation';$('#saveProjectBtn').textContent='Enregistrer la réalisation';setProjectPreview('');
}
function editProject(p){
 if(!p)return;const f=$('#projectForm');
 for(const k of ['id','title','category','description','location','image_url'])f.elements[k].value=p[k]||'';
 f.elements.image.value='';f.elements.published.checked=!!p.published;f.elements.featured.checked=!!p.featured;
 $('#projectFormTitle').textContent='Modifier la réalisation';$('#saveProjectBtn').textContent='Enregistrer les modifications';setProjectPreview(p.image_url||'');
 $('#projectEditor').scrollIntoView({behavior:'smooth',block:'start'});
}
async function deleteProject(id){
 const p=projectRows.find(x=>String(x.id)===String(id));if(!confirm('Supprimer la réalisation « '+(p?.title||'')+' » ? Cette action est définitive.'))return;
 const {error}=await db.from('site_projects').delete().eq('id',id);
 if(error){toast(error.message);return}
 toast('Réalisation supprimée');await loadProjects();refreshOverview();
}
$('#cancelProject')?.addEventListener('click',resetProjectForm);
$('#newProjectBtn')?.addEventListener('click',()=>{resetProjectForm();$('#projectEditor').scrollIntoView({behavior:'smooth',block:'start'});focProjectTitle()});
function focProjectTitle(){setTimeout(()=>$('#projectForm')?.elements.title?.focus(),250)}
$('#projectsSearch')?.addEventListener('input',renderProjects);
$('#projectsStatusFilter')?.addEventListener('change',renderProjects);
$('#projectForm')?.elements.image?.addEventListener('change',e=>{
 const file=e.target.files?.[0];if(!file)return;
 if(!file.type.startsWith('image/')){toast('Veuillez sélectionner un fichier image.');e.target.value='';return}
 if(file.size>5*1024*1024){toast('L’image dépasse la limite de 5 Mo.');e.target.value='';return}
 setProjectPreview(URL.createObjectURL(file));
});
$('#projectForm')?.elements.image_url?.addEventListener('input',e=>{if(e.target.value.trim())setProjectPreview(e.target.value.trim())});
$('#projectForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,fd=new FormData(f),button=$('#saveProjectBtn');button.disabled=true;button.textContent='Enregistrement…';
 try{
  let imageUrl=fd.get('image_url')||null;const file=fd.get('image');
  if(file&&file.size){
   const path=Date.now()+'-'+slugify(file.name);
   const {error:upErr}=await db.storage.from(ASSET_BUCKET).upload(path,file,{upsert:true,contentType:file.type});
   if(upErr){toast('Upload : '+upErr.message);return}
   imageUrl=db.storage.from(ASSET_BUCKET).getPublicUrl(path).data.publicUrl;
  }
  const title=fd.get('title'),id=fd.get('id');
  const payload={title,slug:slugify(title)+'-'+Date.now().toString().slice(-5),category:fd.get('category'),description:fd.get('description'),location:fd.get('location'),image_url:imageUrl,published:f.elements.published.checked,featured:f.elements.featured.checked,updated_at:new Date().toISOString()};
  const result=id?await db.from('site_projects').update(payload).eq('id',id):await db.from('site_projects').insert(payload);
  if(result.error){toast(result.error.message);return}
  toast(id?'Réalisation mise à jour':'Réalisation enregistrée');resetProjectForm();await loadProjects();refreshOverview();
 }finally{button.disabled=false;button.textContent=f.elements.id.value?'Enregistrer les modifications':'Enregistrer la réalisation'}
});

const contentFields=['hero_kicker','hero_title','hero_scope','hero_description','hero_primary','hero_secondary','domains_kicker','domains_title','domains_description','about_kicker','about_title','about_paragraph1','about_paragraph2','about_commitment','projects_kicker','projects_title','projects_description','cta_kicker','cta_title','contact_kicker','contact_title','contact_description','address','phones','emails','footer_slogan'];
const defaultDomains=[{title:'Immobilier',description:'Vente et location de biens, construction de logements et gestion immobilière.'},{title:'Construction',description:'Construction de bâtiments, rénovation, réhabilitation et aménagement de sites.'},{title:'Prestations de services',description:'Externalisation, mise à disposition de personnel et appui technique.'},{title:'Nettoyage',description:'Nettoyage après travaux, entretien régulier et mise à disposition d’agents.'},{title:'Sécurité & Gardiennage',description:'Surveillance de bâtiments, sécurisation de chantiers et agents qualifiés.'},{title:'Logistique',description:'Approvisionnement, stockage, gestion de stock et appui logistique.'},{title:'Transport',description:'Transport de personnel et de marchandises, location de véhicules.'},{title:'Fourniture de matériels',description:'Matériaux de construction, équipements de bureau et fournitures diverses.'}];
function renderDomainsEditor(domains=defaultDomains){const root=$('#domainsEditor');if(!root)return;root.innerHTML=defaultDomains.map((d,i)=>{const value=domains[i]||d;return '<div class="rounded-xl border border-slate-200 p-4 bg-slate-50"><div class="text-xs font-extrabold uppercase tracking-wider text-imbs-blue mb-3">Domaine '+(i+1)+'</div><label class="block text-sm font-semibold">Intitulé<input class="field mt-1" data-domain-title="'+i+'" maxlength="90" value="'+esc(value.title)+'"></label><label class="block text-sm font-semibold mt-3">Description<textarea class="field mt-1" data-domain-description="'+i+'" rows="3" maxlength="350">'+esc(value.description)+'</textarea></label></div>'}).join('')}
function readDomainsEditor(){return defaultDomains.map((d,i)=>({title:$('#domainsEditor [data-domain-title="'+i+'"]')?.value.trim()||d.title,description:$('#domainsEditor [data-domain-description="'+i+'"]')?.value.trim()||d.description}))}
const contentDefaults={
 hero_kicker:'IMBS GROUP SARL · CONAKRY, GUINÉE',hero_title:'Votre partenaire multi-services',hero_scope:'en Guinée',hero_description:'De l’immobilier à la logistique, nous bâtissons l’avenir avec des solutions fiables, adaptées à vos besoins.',hero_primary:'Découvrir nos domaines',hero_secondary:'Parlons de votre projet',
 domains_kicker:'Nos expertises',domains_title:'Des compétences multiples, un même engagement.',domains_description:'IMBS Group mobilise ses savoir-faire et ses ressources pour accompagner les particuliers, les entreprises et les organisations.',
 about_kicker:'À propos d’IMBS Group',about_title:'Un groupe diversifié au service de vos ambitions.',about_paragraph1:'Basée à Hamdallaye, Conakry, IMBS Group SARL est une entreprise multiservices qui intervient dans plusieurs secteurs complémentaires. Notre organisation polyvalente nous permet de proposer des réponses coordonnées aux besoins des particuliers, des entreprises et des institutions.',about_paragraph2:'Notre approche repose sur l’écoute, la fiabilité et la recherche de qualité à chaque étape de nos interventions. Nous construisons des relations professionnelles durables en plaçant les besoins de nos clients au centre de nos priorités.',about_commitment:'La fiabilité au cœur de chaque mission.',
 projects_kicker:'Nos réalisations',projects_title:'Des projets concrets, des engagements tenus.',projects_description:'Découvrez une sélection de projets publiés par notre équipe.',
 cta_kicker:'Votre prochain projet',cta_title:'Construisons ensemble une solution adaptée à vos besoins.',
 contact_kicker:'Contact',contact_title:'Parlons de votre projet.',contact_description:'Notre équipe est à votre écoute pour étudier votre demande et vous orienter vers la solution appropriée.',
 address:'Hamdallaye, Conakry\\nRépublique de Guinée',phones:'+224 629 12 12 49\\n+224 626 97 92 75\\n+224 622 27 66 42\\n+224 620 47 91 50\\n+224 626 51 64 62',emails:'contact@imbsgroup.com\\nmorynabe2010@gmail.com\\nmorynabe2010@yahoo.fr',footer_slogan:'Un partenaire. Des solutions multiples.'
};
async function loadContent(){
 const form=$('#contentForm');if(!form)return;
 $('#contentSaveState').textContent='Chargement…';
 const {data,error}=await db.from('site_content').select('content_value').eq('content_key','homepage').maybeSingle();
 if(error){$('#contentSaveState').textContent='Erreur de chargement';toast(error.message);return}
 const values={...contentDefaults,...(data?.content_value||{})};
 const savedTitle=String(values.hero_title||'Votre partenaire multi-services');
 const scopes=['en Guinée','en Afrique','partout dans le monde'];
 const matchedScope=scopes.find(scope=>savedTitle.toLowerCase().endsWith(' '+scope+'.')||savedTitle.toLowerCase().endsWith(' '+scope));
 if(matchedScope){const suffix=' '+matchedScope;values.hero_title=savedTitle.slice(0,savedTitle.toLowerCase().lastIndexOf(suffix)).replace(/[.\\s]+$/,'').trim();values.hero_scope=matchedScope}
 contentFields.forEach(k=>{if(form.elements[k])form.elements[k].value=values[k]??''});
 ['hero','about'].forEach(key=>{const url=values[key+'_image_url']||'';const field=form.elements[key+'_image_url'];if(field)field.value=url;const preview=$('#'+key+'ImagePreview');if(preview){preview.src=url|| (key==='hero'?'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=75':'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=75');preview.hidden=false}});
 renderDomainsEditor(Array.isArray(values.domains)?values.domains:defaultDomains);
 $('#contentSaveState').textContent=data?'Contenu chargé':'Valeurs par défaut — pas encore enregistrées';
}
$('#contentForm').addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');
 const payload={};contentFields.forEach(k=>{payload[k]=String(form.elements[k]?.value??'').trim()});
 for(const key of ['hero','about']){
  const file=form.elements[key+'_image']?.files?.[0];
  let url=String(form.elements[key+'_image_url']?.value||'').trim();
  if(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){toast('Photo '+key+': JPG, PNG ou WebP de 5 Mo maximum.');button.disabled=false;button.textContent='Enregistrer les modifications';return}
   const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const storagePath='site-content/'+key+'-'+Date.now()+'.'+ext;
   const {error:uploadError}=await db.storage.from(ASSET_BUCKET).upload(storagePath,file,{upsert:true,contentType:file.type});
   if(uploadError){toast('Erreur de téléversement : '+uploadError.message);button.disabled=false;button.textContent='Enregistrer les modifications';return}
   url=db.storage.from(ASSET_BUCKET).getPublicUrl(storagePath).data.publicUrl;
  }
  payload[key+'_image_url']=url;
 }
 payload.hero_title=(payload.hero_title||'Votre partenaire multi-services').replace(/[.\\s]+$/,'');payload.hero_scope=payload.hero_scope||'en Guinée';payload.domains=readDomainsEditor();
 button.disabled=true;button.textContent='Enregistrement…';$('#contentSaveState').textContent='Enregistrement…';
 const {error}=await db.from('site_content').upsert({content_key:'homepage',content_value:payload,updated_at:new Date().toISOString()},{onConflict:'content_key'});
 button.disabled=false;button.textContent='Enregistrer les modifications';
 if(error){$('#contentSaveState').textContent='Échec de l’enregistrement';toast(error.message);return}
 $('#contentSaveState').textContent='Enregistré avec succès';toast('Les contenus du site ont été enregistrés.');
});
$('#reloadContent')?.addEventListener('click',loadContent);
async function refreshAll(){await refreshOverview()}
$('#refreshQuotes').onclick=loadQuotes;
$('#refreshDashboard')?.addEventListener('click',async()=>{const b=$('#refreshDashboard');b.disabled=true;b.textContent='Actualisation…';try{await refreshOverview()}finally{b.disabled=false;b.textContent='↻ Actualiser'}});

/* Extensions de l'espace administrateur IMBS GROUP */
const extraNav = [
  ['profile','user-round','Mon profil'],
  ['articles','newspaper','Actualités'],
  ['categories','tags','Catégories'],
  ['logs','history','Journal d’activité']
];
let activeProfileUser=null;
const nav = document.querySelector('aside nav');
extraNav.forEach(([view,icon,label])=>{
  if(!nav.querySelector('[data-view="'+view+'"]')){
    const b=document.createElement('button');
    b.className='navitem w-full text-left p-3 rounded-lg';
    b.dataset.view=view;
    b.innerHTML='<i data-lucide="'+icon+'" class="inline w-4 mr-2"></i>'+label;
    nav.appendChild(b);
  }
});
const host=document.querySelector('main .max-w-7xl');
const extraViews = [
'<section id="view-profile" class="hidden-view space-y-6"><div><p class="text-xs font-bold uppercase tracking-[.18em] text-imbs-blue">Compte personnel</p><h2 class="text-2xl font-extrabold text-imbs-navy mt-1">Mon profil</h2><p class="text-sm text-slate-500 mt-1">Gérez les informations personnelles associées à votre accès administrateur.</p></div><div class="grid lg:grid-cols-3 gap-5"><article class="bg-white rounded-xl border border-slate-200 p-6 lg:col-span-1"><div class="flex flex-col items-center text-center"><div id="profileAvatar" class="w-24 h-24 rounded-full bg-imbs-navy text-white grid place-items-center text-2xl font-extrabold overflow-hidden">IM</div><label class="btn btn-light text-xs mt-4 cursor-pointer">Choisir une photo<input id="profileAvatarFile" type="file" accept="image/png,image/jpeg,image/webp" class="hidden"></label><button id="removeProfileAvatar" type="button" class="text-xs text-red-600 font-semibold mt-2">Supprimer la photo</button><p class="text-[11px] text-slate-400 mt-2">JPG, PNG ou WebP — 2 Mo maximum</p><h3 id="profileNamePreview" class="font-bold text-imbs-navy text-lg mt-4">Administrateur</h3><p id="profileRolePreview" class="text-sm text-slate-500 mt-1">Administrateur</p><p id="profileEmailPreview" class="text-xs text-slate-500 mt-3 break-all">—</p><span class="status mt-4">Compte actif</span></div></article><article class="bg-white rounded-xl border border-slate-200 p-5 lg:p-6 lg:col-span-2"><div class="mb-5"><h3 class="font-bold text-imbs-navy text-lg">Informations personnelles</h3><p class="text-sm text-slate-500 mt-1">Les modifications sont enregistrées dans votre profil IMBS GROUP.</p></div><form id="profileForm" class="space-y-4"><label class="block text-sm font-semibold">Nom complet<input class="field mt-1" name="full_name" type="text" maxlength="120" required placeholder="Votre nom et prénom"></label><label class="block text-sm font-semibold">Téléphone<input class="field mt-1" name="phone" type="tel" maxlength="30" placeholder="Ex. +224 6XX XX XX XX"></label><div><label class="block text-sm font-semibold">Adresse e-mail</label><input id="profileEmailField" class="field mt-1 bg-slate-50 text-slate-500" type="email" readonly aria-describedby="profileEmailHelp"><p id="profileEmailHelp" class="text-xs text-slate-500 mt-1">L’adresse e-mail de connexion ne peut pas être modifiée depuis ce formulaire.</p></div><div class="flex flex-wrap items-center gap-3 pt-2"><button id="saveProfile" class="btn btn-primary" type="submit">Enregistrer le profil</button><span id="profileMessage" class="text-xs text-slate-500" role="status"></span></div></form></article></div><div class="bg-white rounded-xl border border-slate-200 p-5"><div class="flex items-center gap-3"><span class="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 grid place-items-center"><i data-lucide="shield-check" class="w-5 h-5"></i></span><div><h3 class="font-bold text-imbs-navy">Sécurité du compte</h3><p class="text-sm text-slate-500">Pour modifier votre mot de passe, utilisez Paramètres → Sécurité du compte.</p></div><button type="button" class="btn btn-light ml-auto" data-open-settings>Paramètres de sécurité</button></div></div></section>',
'<section id="view-articles" class="hidden-view space-y-6 news-management"> <div class="news-heading"><div><p class="news-eyebrow">COMMUNICATION · IMBS GROUP</p><h2>Actualités</h2><p>Rédigez, organisez et diffusez les informations de votre entreprise.</p></div><div class="news-heading-actions"><span class="news-sync"><i></i> Espace éditorial</span><button id="reloadArticles" class="btn btn-light" type="button">↻ Actualiser</button><button id="newArticle" class="btn btn-primary" type="button">＋ Nouvelle actualité</button></div></div> <div class="news-stats"><article><span class="news-stat-icon">▤</span><div><small>Total des articles</small><strong id="newsTotal">—</strong></div></article><article><span class="news-stat-icon published">✓</span><div><small>Publiés</small><strong id="newsPublished">—</strong></div></article><article><span class="news-stat-icon draft">✎</span><div><small>Brouillons</small><strong id="newsDraft">—</strong></div></article><article><span class="news-stat-icon archived">◷</span><div><small>Archivés</small><strong id="newsArchived">—</strong></div></article></div> <div class="news-editor" id="newsEditor"><div class="news-editor-heading"><div><span class="news-eyebrow">ÉDITEUR DE CONTENU</span><h3 id="articleEditorTitle">Rédiger une actualité</h3><p>Les champs marqués d’un astérisque sont obligatoires.</p></div><span class="news-editor-mark">IMBS / NEWSROOM</span></div> <form id="articleForm" class="news-form"><input type="hidden" name="id"><div class="news-form-grid"> <label class="news-field news-span-2">Titre de l’actualité <b>*</b><input class="field" name="title" required minlength="3" maxlength="180" placeholder="Ex. IMBS GROUP lance un nouveau projet"></label> <label class="news-field">Catégorie<select class="field" name="category_id" id="articleCategory"><option value="">Sans catégorie</option></select></label> <label class="news-field">Statut de publication<select class="field" name="status"><option value="draft">Brouillon</option><option value="published">Publié</option><option value="archived">Archivé</option></select></label> <label class="news-field news-span-2">Résumé<textarea class="field" name="excerpt" rows="3" maxlength="400" placeholder="Un résumé court pour présenter l’article…"></textarea><small>400 caractères maximum.</small></label> <label class="news-field news-span-2">Contenu de l’article <b>*</b><textarea class="field news-body-input" name="body" rows="10" required placeholder="Rédigez le contenu complet de votre actualité…"></textarea></label> <label class="news-field">Importer une image de couverture<input class="field" name="cover" type="file" accept="image/png,image/jpeg,image/webp"><small>JPG, PNG ou WebP · 5 Mo maximum.</small></label> <label class="news-field">Ou URL de l’image<input class="field" name="cover_image_url" type="url" placeholder="https://…"></label> <div class="news-cover-preview news-span-2" id="articleCoverPreview"><div class="news-cover-empty"><span>▧</span><p>Aucune image de couverture sélectionnée</p></div></div> </div><div class="news-form-actions"><span id="articleFormMessage" role="status"></span><div><button class="btn btn-light" id="resetArticle" type="button">Réinitialiser</button><button class="btn btn-primary" id="saveArticle" type="submit">Enregistrer l’actualité</button></div></div></form></div> <div class="news-library"><div class="news-library-heading"><div><span class="news-eyebrow">BIBLIOTHÈQUE ÉDITORIALE</span><h3>Vos actualités</h3><p>Retrouvez et gérez les articles enregistrés.</p></div><span class="news-library-count" id="newsLibraryCount">0 article</span></div> <div class="news-toolbar"><label class="news-search"><span>⌕</span><input id="articlesSearch" type="search" placeholder="Rechercher un titre, un résumé…"></label><select class="field news-filter" id="articlesStatusFilter"><option value="all">Tous les statuts</option><option value="published">Publiés</option><option value="draft">Brouillons</option><option value="archived">Archivés</option></select></div> <div id="articlesList" class="news-grid"><div class="news-empty">Chargement des actualités…</div></div></div></section>', `<section id="view-categories" class="hidden-view space-y-6 category-management">
<div class="category-heading"><div><span class="category-eyebrow">ORGANISATION ÉDITORIALE · IMBS GROUP</span><h2>Catégories d’actualités</h2><p>Classez vos publications pour faciliter leur navigation et leur découverte sur le site.</p></div><div class="category-heading-actions"><span class="category-sync"><i></i> Gestion des catégories</span><button type="button" class="btn btn-light" id="reloadCategories">↻ Actualiser</button></div></div>
<div class="category-stats"><article><span class="category-stat-icon">▤</span><div><small>Catégories enregistrées</small><strong id="categoryTotal">—</strong></div></article><article><span class="category-stat-icon used">✓</span><div><small>Catégories utilisées</small><strong id="categoryUsed">—</strong></div></article><article><span class="category-stat-icon empty">○</span><div><small>Catégories sans article</small><strong id="categoryEmpty">—</strong></div></article></div>
<div class="category-layout"><section class="category-editor"><div class="category-card-heading"><span class="category-eyebrow">FORMULAIRE</span><h3 id="categoryEditorTitle">Créer une catégorie</h3><p>Un nom clair aide les visiteurs à retrouver vos actualités.</p></div><form id="categoryForm"><input type="hidden" name="id"><label class="category-field">Nom de la catégorie <b>*</b><input class="field" name="name" required minlength="2" maxlength="80" placeholder="Ex. Vie de l’entreprise"></label><label class="category-field">Identifiant URL (slug)<input class="field" name="slug" maxlength="100" placeholder="vie-de-l-entreprise"><small>Généré automatiquement si vous le laissez vide.</small></label><div class="category-form-actions"><button class="btn btn-light" type="button" id="cancelCategory">Annuler</button><button class="btn btn-primary" type="submit" id="saveCategory">Ajouter la catégorie</button></div><p id="categoryFormMessage" role="status"></p></form><div class="category-tip"><b>Conseil éditorial</b><p>Privilégiez des catégories courtes et cohérentes. Un même thème doit conserver la même catégorie dans toutes les publications.</p></div></section>
<section class="category-library"><div class="category-library-heading"><div><span class="category-eyebrow">BIBLIOTHÈQUE</span><h3>Vos catégories</h3><p>Consultez leur utilisation et gérez chaque catégorie.</p></div><span class="category-library-count" id="categoryLibraryCount">0 catégorie</span></div><div class="category-toolbar"><label class="category-search"><span>⌕</span><input id="categorySearch" type="search" placeholder="Rechercher une catégorie…"></label></div><div id="categoriesList" class="category-list"><div class="category-empty">Chargement des catégories…</div></div></section></div></section>`,
'<section id="view-logs" class="hidden-view activity-log-page"><div class="activity-log-heading"><div><span class="activity-log-eyebrow">SÉCURITÉ & TRAÇABILITÉ</span><h2>Journal d’activité</h2><p>Suivez les opérations réalisées dans votre espace d’administration.</p></div><div class="activity-log-actions"><button id="logsExport" class="btn btn-light"><i data-lucide="download"></i> Exporter CSV</button><button id="reloadLogs" class="btn btn-primary"><i data-lucide="refresh-cw"></i> Actualiser</button></div></div><div class="activity-log-stats"><article><span>Événements chargés</span><b id="logsTotalCount">0</b></article><article><span>Créations</span><b id="logsCreateCount">0</b></article><article><span>Modifications</span><b id="logsUpdateCount">0</b></article><article><span>Suppressions</span><b id="logsDeleteCount">0</b></article></div><div class="activity-log-filter"><label class="activity-log-search"><i data-lucide="search"></i><input id="logsSearch" type="search" placeholder="Rechercher une action, un utilisateur, un module…"></label><select id="logsActionFilter" aria-label="Filtrer par action"><option value="all">Toutes les actions</option></select><label class="activity-log-date"><span>Du</span><input id="logsDateFrom" type="date"></label><label class="activity-log-date"><span>Au</span><input id="logsDateTo" type="date"></label><button id="logsResetFilters" class="btn btn-light">Réinitialiser</button></div><div class="activity-log-list-head"><b>Historique des opérations</b><span id="logsResultCount">Chargement…</span></div><div id="logsList" class="activity-log-list">Chargement…</div><div class="activity-log-pagination"><button id="logsPrev" class="btn btn-light" disabled>Précédent</button><button id="logsNext" class="btn btn-light" disabled>Suivant</button></div></section>'
];
extraViews.forEach(html=>{const id=html.match(/id="(view-[^"]+)"/)[1];if(!document.getElementById(id))host.insertAdjacentHTML('beforeend',html)});
const baseNavigate = navigate;
navigate = function(view){
  document.querySelectorAll('[id^="view-"]').forEach(el=>el.classList.add('hidden-view'));
  const target=$('#view-'+view);if(target)target.classList.remove('hidden-view');
  document.querySelectorAll('.navitem').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  $('#pageTitle').textContent=({overview:"Vue d'ensemble",quotes:'Demandes de devis',projects:'Réalisations',content:'Contenus du site',settings:'Paramètres',profile:'Mon profil',articles:'Actualités',categories:'Catégories',logs:'Journal d’activité'})[view]||view;
  if(view==='profile'&&activeProfileUser)loadAdminProfile(activeProfileUser,currentAdminRole);
  if(view==='articles'){loadCategories();loadArticles()}
  if(view==='categories')loadCategories();
  if(view==='logs')loadLogs();
};
nav.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)navigate(b.dataset.view)});
document.querySelector('[data-open-settings]')?.addEventListener('click',()=>navigate('settings'));

async function loadAdminProfile(user,role){
 activeProfileUser=user;
 const {data,error}=await db.from('profiles').select('full_name,phone').eq('id',user.id).maybeSingle();
 if(error)console.warn('Lecture du profil:',error.message);
 const fullName=data?.full_name||user.user_metadata?.full_name||user.user_metadata?.name||'';
 const phone=data?.phone||user.user_metadata?.phone||'';
 const email=user.email||'';
 const initials=(fullName||email||'IM').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'IM';
 const roleLabels={super_admin:'Super administrateur',owner:'Propriétaire',admin:'Administrateur',editor:'Éditeur'};
 const roleLabel=roleLabels[role]||role||'Administrateur';
 const put=(id,value)=>{const el=$('#'+id);if(el)el.textContent=value};
 put('adminDisplayName',fullName||'Administrateur');
 const avatarUrl=user.user_metadata?.avatar_url||'';
 const paintAvatar=(id)=>{const el=$('#'+id);if(!el)return;if(avatarUrl){el.textContent='';const img=document.createElement('img');img.src=avatarUrl;img.alt='Photo de profil';img.className='w-full h-full object-cover rounded-full';el.appendChild(img)}else{el.textContent=initials}};
 paintAvatar('adminAvatar');paintAvatar('profileAvatar');
 put('profileNamePreview',fullName||'Administrateur');put('profileRolePreview',roleLabel);put('profileEmailPreview',email);const emailField=$('#profileEmailField');if(emailField)emailField.value=email;
 const form=$('#profileForm');if(form){form.elements.full_name.value=fullName;form.elements.phone.value=phone}
}
$('#sidebarProfile')?.addEventListener('click',()=>navigate('profile'));

$('#profileAvatarFile')?.addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 const message=$('#profileMessage');
 if(!activeProfileUser)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){message.textContent='Choisissez une image JPG, PNG ou WebP de 2 Mo maximum.';e.target.value='';return}
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path='avatars/'+activeProfileUser.id+'.'+ext;
 message.textContent='Téléversement de la photo…';
 const {error:uploadError}=await db.storage.from(ASSET_BUCKET).upload(path,file,{upsert:true,contentType:file.type});
 if(uploadError){message.textContent='Échec du téléversement : '+uploadError.message;return}
 const {data}=db.storage.from(ASSET_BUCKET).getPublicUrl(path);
 const {error}=await db.auth.updateUser({data:{avatar_url:data.publicUrl}});
 if(error){message.textContent='Photo téléversée, mais profil non actualisé : '+error.message;return}
 activeProfileUser={...activeProfileUser,user_metadata:{...(activeProfileUser.user_metadata||{}),avatar_url:data.publicUrl}};
 await loadAdminProfile(activeProfileUser,currentAdminRole);
 message.textContent='Photo de profil mise à jour.';toast('Photo de profil mise à jour.');
});
$('#removeProfileAvatar')?.addEventListener('click',async()=>{
 if(!activeProfileUser)return;
 const message=$('#profileMessage');
 const {error}=await db.auth.updateUser({data:{avatar_url:null}});
 if(error){message.textContent='Suppression impossible : '+error.message;return}
 activeProfileUser={...activeProfileUser,user_metadata:{...(activeProfileUser.user_metadata||{}),avatar_url:null}};
 await loadAdminProfile(activeProfileUser,currentAdminRole);
 message.textContent='Photo supprimée. Les initiales sont affichées.';toast('Photo de profil supprimée.');
});

$('#profileForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!activeProfileUser)return;
 const form=e.currentTarget,button=$('#saveProfile'),message=$('#profileMessage');
 const fullName=form.elements.full_name.value.trim(),phone=form.elements.phone.value.trim();
 if(!fullName){message.textContent='Le nom complet est obligatoire.';return}
 button.disabled=true;button.textContent='Enregistrement…';message.textContent='Enregistrement du profil…';
 const payload={id:activeProfileUser.id,full_name:fullName,phone,updated_at:new Date().toISOString()};
 const {error}=await db.from('profiles').upsert(payload,{onConflict:'id'});
 if(error){button.disabled=false;button.textContent='Enregistrer le profil';message.textContent='Échec : '+error.message;return}
 const {error:metaError}=await db.auth.updateUser({data:{full_name:fullName,phone}});
 button.disabled=false;button.textContent='Enregistrer le profil';
 if(metaError){message.textContent='Profil enregistré, mais les métadonnées du compte n’ont pas été actualisées : '+metaError.message;return}
 await loadAdminProfile({...activeProfileUser,user_metadata:{...(activeProfileUser.user_metadata||{}),full_name:fullName,phone}},currentAdminRole);
 message.textContent='Profil mis à jour avec succès.';toast('Votre profil a été mis à jour.');
});
document.querySelector('[data-open-settings]')?.addEventListener('click',()=>navigate('settings'));

let categoryRows=[];
function resetCategoryForm(){
 const f=$('#categoryForm');if(!f)return;f.reset();f.elements.id.value='';$('#categoryEditorTitle').textContent='Créer une catégorie';$('#saveCategory').textContent='Ajouter la catégorie';$('#categoryFormMessage').textContent='';
}
function renderCategories(){
 const box=$('#categoriesList');if(!box)return;
 const q=String($('#categorySearch')?.value||'').trim().toLocaleLowerCase('fr');
 const rows=categoryRows.filter(c=>(c.name||'').toLocaleLowerCase('fr').includes(q)||(c.slug||'').toLocaleLowerCase('fr').includes(q));
 const used=categoryRows.filter(c=>(c.article_count||0)>0).length;
 $('#categoryTotal').textContent=categoryRows.length;$('#categoryUsed').textContent=used;$('#categoryEmpty').textContent=categoryRows.length-used;
 $('#categoryLibraryCount').textContent=rows.length+' catégorie'+(rows.length>1?'s':'');
 box.innerHTML=rows.map(c=>'<article class="category-row"><span class="category-row-icon">#</span><div class="category-row-main"><b>'+esc(c.name)+'</b><small>/'+esc(c.slug||'')+'</small></div><span class="category-usage"><strong>'+c.article_count+'</strong><small>article'+(c.article_count>1?'s':'')+'</small></span><div class="category-row-actions"><button type="button" class="btn btn-light edit-category" data-id="'+esc(c.id)+'">✎ Modifier</button><button type="button" class="btn btn-light delete-category" data-id="'+esc(c.id)+'">Supprimer</button></div></article>').join('')||'<div class="category-empty"><span>⌕</span><b>Aucune catégorie trouvée</b><p>Modifiez votre recherche ou créez une catégorie.</p></div>';
}
async function loadCategories(){
 const box=$('#categoriesList');if(box)box.innerHTML='<div class="category-empty">Chargement des catégories…</div>';
 const [{data,error},{data:articles,error:articleError}]=await Promise.all([
  db.from('article_categories').select('*').order('name'),
  db.from('articles').select('category_id')
 ]);
 if(error){if(box)box.innerHTML='<div class="category-empty category-error">Impossible de charger les catégories : '+esc(error.message)+'</div>';return}
 if(articleError){if(box)box.innerHTML='<div class="category-empty category-error">Impossible de compter les articles : '+esc(articleError.message)+'</div>';return}
 const counts={};(articles||[]).forEach(a=>{if(a.category_id)counts[a.category_id]=(counts[a.category_id]||0)+1});
 categoryRows=(data||[]).map(c=>({...c,article_count:counts[c.id]||0}));
 const select=$('#articleCategory'),selected=select?.value||'';
 if(select)select.innerHTML='<option value="">Sans catégorie</option>'+categoryRows.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 if(select&&categoryRows.some(c=>c.id===selected))select.value=selected;
 renderCategories();
}
$('#categoryForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),id=String(fd.get('id')||''),name=String(fd.get('name')||'').trim(),slug=slugify(String(fd.get('slug')||'').trim()||name);
 if(!name)return;
 const button=$('#saveCategory'),message=$('#categoryFormMessage');button.disabled=true;button.textContent='Enregistrement…';message.textContent='Enregistrement en cours…';
 const result=id?await db.from('article_categories').update({name,slug}).eq('id',id):await db.from('article_categories').insert({name,slug});
 button.disabled=false;button.textContent=id?'Enregistrer les modifications':'Ajouter la catégorie';
 if(result.error){message.textContent='Échec : '+result.error.message;toast('Catégorie non enregistrée : '+result.error.message);return}
 toast(id?'Catégorie mise à jour':'Catégorie ajoutée');resetCategoryForm();await loadCategories();
});
$('#categoriesList')?.addEventListener('click',async e=>{
 const edit=e.target.closest('.edit-category');
 if(edit){const c=categoryRows.find(x=>x.id===edit.dataset.id);if(!c)return;const f=$('#categoryForm');f.elements.id.value=c.id;f.elements.name.value=c.name||'';f.elements.slug.value=c.slug||'';$('#categoryEditorTitle').textContent='Modifier une catégorie';$('#saveCategory').textContent='Enregistrer les modifications';$('#categoryFormMessage').textContent='Modification de : '+c.name;$('#categoryForm').scrollIntoView({behavior:'smooth',block:'start'});return}
 const b=e.target.closest('.delete-category');if(!b)return;
 const c=categoryRows.find(x=>x.id===b.dataset.id);if(!c)return;
 if(c.article_count>0){toast('Suppression impossible : cette catégorie est associée à '+c.article_count+' article(s). Réaffectez d’abord ces articles.');return}
 if(!confirm('Supprimer définitivement la catégorie « '+c.name+' » ?'))return;
 const {error}=await db.from('article_categories').delete().eq('id',c.id);
 if(error){toast('Suppression impossible : '+error.message);return}
 toast('Catégorie supprimée');resetCategoryForm();await loadCategories();await loadArticles();
});
$('#categorySearch')?.addEventListener('input',renderCategories);
$('#cancelCategory')?.addEventListener('click',resetCategoryForm);
$('#reloadCategories')?.addEventListener('click',async()=>{
 const button=$('#reloadCategories');if(!button||button.disabled)return;
 button.disabled=true;const label=button.textContent;button.textContent='Actualisation…';
 try{await loadCategories();}finally{button.disabled=false;button.textContent=label}
});
let articleRows=[];
const articleStatusLabels={published:'Publié',draft:'Brouillon',archived:'Archivé'};
let articlePreviewObjectUrl=null;
function setArticleCoverPreview(url){
 const box=$('#articleCoverPreview');if(!box)return;
 box.innerHTML=url?'<img src="'+esc(url)+'" alt="Aperçu de la couverture"><span class="news-preview-label">APERÇU DE COUVERTURE</span>':'<div class="news-cover-empty"><span>▧</span><p>Aucune image de couverture sélectionnée</p></div>';
}
function renderArticles(){
 const box=$('#articlesList');if(!box)return;
 const q=String($('#articlesSearch')?.value||'').trim().toLocaleLowerCase('fr');
 const status=$('#articlesStatusFilter')?.value||'all';
 const filtered=articleRows.filter(a=>(status==='all'||a.status===status)&&(!q||[a.title,a.excerpt,a.body,a.article_categories?.name].join(' ').toLocaleLowerCase('fr').includes(q)));
 const count=(s)=>articleRows.filter(a=>a.status===s).length;
 $('#newsTotal').textContent=articleRows.length;$('#newsPublished').textContent=count('published');$('#newsDraft').textContent=count('draft');$('#newsArchived').textContent=count('archived');
 $('#newsLibraryCount').textContent=filtered.length+' article'+(filtered.length>1?'s':'');
 box.innerHTML=filtered.map(a=>'<article class="news-card"><div class="news-card-image">'+(a.cover_image_url?'<img src="'+esc(a.cover_image_url)+'" alt="'+esc(a.title)+'" loading="lazy">':'<div class="news-card-no-image"><span>IMBS</span><small>ACTUALITÉS</small></div>')+'<span class="news-status news-status-'+esc(a.status)+'">'+esc(articleStatusLabels[a.status]||a.status)+'</span></div><div class="news-card-content"><div class="news-card-meta"><span>'+esc(a.article_categories?.name||'Sans catégorie')+'</span><time>'+((a.published_at||a.created_at)?new Date(a.published_at||a.created_at).toLocaleDateString('fr-FR'):'Date non définie')+'</time></div><h4>'+esc(a.title)+'</h4><p>'+esc(a.excerpt||String(a.body||'').slice(0,150))+'</p><div class="news-card-actions"><button type="button" class="btn btn-light edit-article" data-id="'+esc(a.id)+'">✎ Modifier</button><button type="button" class="btn btn-light news-delete delete-article" data-id="'+esc(a.id)+'">Supprimer</button></div></div></article>').join('')||'<div class="news-empty"><span>▤</span><b>Aucune actualité trouvée</b><p>Modifiez votre recherche ou créez une nouvelle actualité.</p></div>';
}
async function loadArticles(){
 const box=$('#articlesList');if(!box)return;box.innerHTML='<div class="news-empty">Chargement des actualités…</div>';
 const {data,error}=await db.from('articles').select('*,article_categories(name)').order('created_at',{ascending:false});
 if(error){box.innerHTML='<div class="news-empty news-error">Impossible de charger les actualités : '+esc(error.message)+'</div>';return}
 articleRows=data||[];renderArticles();
}
function resetArticleForm(){
 const f=$('#articleForm');if(!f)return;f.reset();f.elements.id.value='';$('#articleEditorTitle').textContent='Rédiger une actualité';$('#saveArticle').textContent='Enregistrer l’actualité';$('#articleFormMessage').textContent='';setArticleCoverPreview('');
 if(articlePreviewObjectUrl){URL.revokeObjectURL(articlePreviewObjectUrl);articlePreviewObjectUrl=null}
}
function editArticle(id){
 const a=articleRows.find(x=>x.id===id);if(!a)return;const f=$('#articleForm');
 ['id','title','category_id','excerpt','body','cover_image_url','status'].forEach(k=>{if(f.elements[k])f.elements[k].value=a[k]??''});
 $('#articleEditorTitle').textContent='Modifier l’actualité';$('#saveArticle').textContent='Enregistrer les modifications';$('#articleFormMessage').textContent='Modification de : '+a.title;setArticleCoverPreview(a.cover_image_url||'');
 $('#newsEditor').scrollIntoView({behavior:'smooth',block:'start'});
}
$('#articleForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),button=$('#saveArticle'),message=$('#articleFormMessage');
 const title=String(fd.get('title')||'').trim(),body=String(fd.get('body')||'').trim(),id=String(fd.get('id')||'');
 if(!title||!body){message.textContent='Le titre et le contenu sont obligatoires.';return}
 button.disabled=true;button.textContent='Enregistrement…';message.textContent='Enregistrement en cours…';
 try{
  let cover=String(fd.get('cover_image_url')||'').trim()||null;const file=fd.get('cover');
  if(file&&file.size){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw new Error('Image invalide : JPG, PNG ou WebP de 5 Mo maximum.');
   const path='articles/'+Date.now()+'-'+slugify(file.name);const {error:uploadError}=await db.storage.from(ASSET_BUCKET).upload(path,file,{upsert:true,contentType:file.type});
   if(uploadError)throw new Error('Téléversement de l’image : '+uploadError.message);
   cover=db.storage.from(ASSET_BUCKET).getPublicUrl(path).data.publicUrl;
  }else if(id&&!cover){cover=articleRows.find(a=>a.id===id)?.cover_image_url||null}
  const old=articleRows.find(a=>a.id===id);
  const status=String(fd.get('status')||'draft');
  const payload={title,slug:old?.slug||slugify(title)+'-'+Date.now().toString().slice(-5),excerpt:String(fd.get('excerpt')||'').trim(),body,category_id:String(fd.get('category_id')||'')||null,cover_image_url:cover,status,published_at:status==='published'?(old?.published_at||new Date().toISOString()):null,updated_at:new Date().toISOString(),author_id:(await db.auth.getUser()).data.user?.id||null};
  const result=id?await db.from('articles').update(payload).eq('id',id):await db.from('articles').insert(payload);
  if(result.error)throw new Error(result.error.message);
  toast(id?'Actualité mise à jour':'Actualité enregistrée');resetArticleForm();await loadArticles();
 }catch(err){message.textContent='Échec : '+err.message;toast('Enregistrement impossible : '+err.message)}
 finally{button.disabled=false;if($('#articleForm'))button.textContent=$('#articleForm').elements.id.value?'Enregistrer les modifications':'Enregistrer l’actualité'}
});
$('#articlesList')?.addEventListener('click',async e=>{
 const edit=e.target.closest('.edit-article');if(edit){editArticle(edit.dataset.id);return}
 const b=e.target.closest('.delete-article');if(!b)return;if(!confirm('Supprimer définitivement cette actualité ?'))return;
 const {error}=await db.from('articles').delete().eq('id',b.dataset.id);toast(error?error.message:'Actualité supprimée');if(!error)await loadArticles();
});
$('#articlesSearch')?.addEventListener('input',renderArticles);
$('#articlesStatusFilter')?.addEventListener('change',renderArticles);
$('#newArticle')?.addEventListener('click',()=>{resetArticleForm();$('#newsEditor').scrollIntoView({behavior:'smooth',block:'start'});$('#articleForm').elements.title.focus()});
$('#articleCoverPreview')?.addEventListener('click',()=>$('#articleForm')?.elements.cover.click());
$('#articleForm')?.elements.cover?.addEventListener('change',e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){toast('Choisissez une image JPG, PNG ou WebP de 5 Mo maximum.');e.target.value='';return}if(articlePreviewObjectUrl)URL.revokeObjectURL(articlePreviewObjectUrl);articlePreviewObjectUrl=URL.createObjectURL(file);setArticleCoverPreview(articlePreviewObjectUrl)});
$('#articleForm')?.elements.cover_image_url?.addEventListener('input',e=>{if(e.target.value.trim())setArticleCoverPreview(e.target.value.trim())});
$('#resetArticle')?.addEventListener('click',resetArticleForm);
$('#reloadArticles')?.addEventListener('click',async()=>{
 const button=$('#reloadArticles');if(!button||button.disabled)return;
 const original=button.textContent;button.disabled=true;button.textContent='Actualisation…';
 try{await Promise.all([loadCategories(),loadArticles()]);}
 finally{button.disabled=false;button.textContent=original}
});
$('#reloadLogs')?.addEventListener('click',loadLogs);
let activityLogRows=[];
let activityLogPage=0;
const activityLogPageSize=30;
function renderLogs(){
 const box=$('#logsList');if(!box)return;
 const query=String($('#logsSearch')?.value||'').trim().toLocaleLowerCase('fr');
 const action=$('#logsActionFilter')?.value||'all';
 const from=$('#logsDateFrom')?.value||'',to=$('#logsDateTo')?.value||'';
 const rows=activityLogRows.filter(x=>{
  const hay=[x.action,x.entity_type,x.entity_id,x.actor_name,x.actor_id,JSON.stringify(x.details||{})].join(' ').toLocaleLowerCase('fr');
  const day=String(x.created_at||'').slice(0,10);
  return (!query||hay.includes(query))&&(action==='all'||x.action===action)&&(!from||day>=from)&&(!to||day<=to);
 });
 const pages=Math.max(1,Math.ceil(rows.length/activityLogPageSize));
 activityLogPage=Math.min(activityLogPage,pages-1);
 const pageRows=rows.slice(activityLogPage*activityLogPageSize,(activityLogPage+1)*activityLogPageSize);
 const set=(id,value)=>{const el=$('#'+id);if(el)el.textContent=value};
 set('logsTotalCount',activityLogRows.length);
 set('logsCreateCount',activityLogRows.filter(x=>/insert|create|invite/i.test(x.action)).length);
 set('logsUpdateCount',activityLogRows.filter(x=>/update/i.test(x.action)).length);
 set('logsDeleteCount',activityLogRows.filter(x=>/delete/i.test(x.action)).length);
 set('logsResultCount',rows.length+' résultat(s) · page '+(activityLogPage+1)+' / '+pages);
 const actionLabel=a=>({record_insert:'Création',record_update:'Modification',record_delete:'Suppression',admin_user_invited:'Invitation',admin_user_deleted:'Suppression utilisateur',admin_user_updated:'Modification utilisateur'}[a]||String(a||'Action').replace(/_/g,' '));
 box.innerHTML=pageRows.map(x=>{
  const date=x.created_at?new Date(x.created_at).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}):'Date inconnue';
  const detail=JSON.stringify(x.details||{},null,2);
  return '<article class="activity-log-row"><div class="activity-log-icon"><i data-lucide="'+(/delete/i.test(x.action)?'trash-2':/update/i.test(x.action)?'pencil':/insert|invite|create/i.test(x.action)?'plus-circle':'activity')+'"></i></div><div class="activity-log-main"><div class="activity-log-top"><b>'+esc(actionLabel(x.action))+'</b><time>'+esc(date)+'</time></div><p>'+esc(x.entity_type||'Administration')+(x.entity_id?' · '+esc(x.entity_id):'')+'</p><div class="activity-log-meta"><span><i data-lucide="user"></i>'+esc(x.actor_name|| (x.actor_id?String(x.actor_id).slice(0,8)+'…':'Système'))+'</span><span><i data-lucide="shield-check"></i>'+esc(x.severity||'info')+'</span></div><button type="button" class="activity-log-detail-btn" data-log-detail="'+esc(x.id)+'"><i data-lucide="file-search"></i>Consulter les détails</button></div></article>';
 }).join('')||'<div class="activity-log-empty"><i data-lucide="inbox"></i><b>Aucune activité trouvée</b><span>Modifiez les filtres ou actualisez le journal.</span></div>';
 const prev=$('#logsPrev'),next=$('#logsNext');if(prev)prev.disabled=activityLogPage===0;if(next)next.disabled=activityLogPage>=pages-1;
 if(window.lucide)lucide.createIcons();
}

// Consultation détaillée d'une entrée du journal
function closeActivityDetail(){const modal=$('#activityDetailModal');if(modal){modal.remove();document.body.classList.remove('activity-detail-open')}}
function openActivityDetail(log){
 const actionLabel=a=>({record_insert:'Création',record_update:'Modification',record_delete:'Suppression',admin_user_invited:'Invitation',admin_user_deleted:'Suppression utilisateur',admin_user_updated:'Modification utilisateur'}[a]||String(a||'Action').replace(/_/g,' '));
 closeActivityDetail();
 const date=log.created_at?new Date(log.created_at).toLocaleString('fr-FR',{dateStyle:'full',timeStyle:'medium'}):'Date inconnue';
 const details=log.details&&typeof log.details==='object'?log.details:{};
 const entries=Object.entries(details);
 const fieldLabels={role:'Rôle',email:'Adresse e-mail',invited_by:'Invité par',source:'Origine',table:'Table',old:'Ancienne valeur',new:'Nouvelle valeur',old_values:'Anciennes valeurs',new_values:'Nouvelles valeurs'};
 const cards=entries.length?entries.map(([key,value])=>{
  const val=typeof value==='object'&&value!==null?JSON.stringify(value,null,2):String(value??'—');
  return '<div class="activity-detail-field"><span>'+esc(fieldLabels[key]||key.replace(/_/g,' '))+'</span><strong>'+esc(val)+'</strong></div>';
 }).join(''):'<div class="activity-detail-empty">Aucune information complémentaire n’a été enregistrée pour cette opération.</div>';
 const raw=JSON.stringify(details,null,2);
 const modal=document.createElement('div');modal.id='activityDetailModal';modal.className='activity-detail-overlay';
 modal.innerHTML='<section class="activity-detail-modal" role="dialog" aria-modal="true" aria-labelledby="activityDetailTitle"><header class="activity-detail-header"><div><span class="activity-detail-kicker">TRAÇABILITÉ · IMBS GROUP</span><h2 id="activityDetailTitle">'+esc(actionLabel(log.action))+'</h2><p>Informations détaillées sur cette opération</p></div><button type="button" class="activity-detail-close" aria-label="Fermer" data-detail-close><i data-lucide="x"></i></button></header><div class="activity-detail-summary"><div><span>Acteur</span><b>'+esc(log.actor_name||(log.actor_id?String(log.actor_id).slice(0,8)+'…':'Système'))+'</b></div><div><span>Date et heure</span><b>'+esc(date)+'</b></div><div><span>Module</span><b>'+esc(log.entity_type||'Administration')+'</b></div><div><span>Identifiant de l’élément</span><b>'+esc(log.entity_id||'Non renseigné')+'</b></div><div><span>Niveau</span><b class="activity-detail-severity">'+esc(log.severity||'info')+'</b></div><div><span>Identifiant de journal</span><b>'+esc(log.id||'—')+'</b></div></div><div class="activity-detail-body"><div class="activity-detail-section-title"><i data-lucide="list-checks"></i><h3>Données enregistrées</h3></div><div class="activity-detail-fields">'+cards+'</div><div class="activity-detail-raw"><button type="button" class="activity-detail-raw-toggle" data-technical-toggle aria-expanded="false">Afficher les données techniques (JSON) <span aria-hidden="true">＋</span></button><pre data-technical-content hidden>'+esc(raw)+'</pre></div></div><footer class="activity-detail-footer"><button type="button" class="activity-detail-copy" data-detail-copy><i data-lucide="copy"></i>Copier les détails</button><button type="button" class="activity-detail-done" data-detail-close>Fermer</button></footer></section>';
 document.body.appendChild(modal);document.body.classList.add('activity-detail-open');if(window.lucide)lucide.createIcons();
 modal.querySelector('[data-detail-close]')?.focus();
 modal.addEventListener('click',async e=>{
  if(e.target===modal||e.target.closest('[data-detail-close]')){closeActivityDetail();return}
  const technicalToggle=e.target.closest('[data-technical-toggle]');
  if(technicalToggle){const panel=modal.querySelector('[data-technical-content]');const expanded=technicalToggle.getAttribute('aria-expanded')==='true';technicalToggle.setAttribute('aria-expanded',String(!expanded));panel.hidden=expanded;technicalToggle.querySelector('span').textContent=expanded?'＋':'－';technicalToggle.firstChild.textContent=expanded?'Afficher les données techniques (JSON) ':'Masquer les données techniques (JSON) ';return}
  if(e.target.closest('[data-detail-copy]')){
   const textContent='Action: '+actionLabel(log.action)+'\nActeur: '+(log.actor_name||log.actor_id||'Système')+'\nDate: '+date+'\nModule: '+(log.entity_type||'Administration')+'\nÉlément: '+(log.entity_id||'—')+'\nDétails:\n'+raw;
   const btn=e.target.closest('[data-detail-copy]');
   try{await navigator.clipboard.writeText(textContent);btn.innerHTML='<i data-lucide="check"></i>Copié';if(window.lucide)lucide.createIcons()}
   catch(_){toast('Copie impossible depuis ce navigateur')}
  }
 });
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-log-detail]');
 if(!btn)return;
 e.preventDefault();
 const log=activityLogRows.find(row=>String(row.id)===String(btn.dataset.logDetail));
 if(!log){console.error('Journal IMBS : entrée introuvable',btn.dataset.logDetail);toast('Impossible de retrouver cette entrée. Actualisez le journal.');return;}
 try{openActivityDetail(log)}catch(error){console.error('Ouverture des détails du journal impossible:',error);toast('Erreur lors de l’ouverture des détails. Consultez la console.');}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#activityDetailModal'))closeActivityDetail()});

async function loadLogs(){
 const box=$('#logsList');if(!box)return;box.innerHTML='<p class="text-sm text-slate-400 p-5">Chargement du journal…</p>';
 const {data,error}=await db.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(500);
 if(error){box.innerHTML='<p class="text-sm text-red-600 p-5">Impossible de charger le journal : '+esc(error.message)+'</p>';return}
 activityLogRows=data||[];
 const ids=[...new Set(activityLogRows.map(x=>x.actor_id).filter(Boolean))];
 if(ids.length){
  const {data:profiles}=await db.from('profiles').select('id,full_name').in('id',ids);
  const names=new Map((profiles||[]).map(p=>[p.id,p.full_name]));
  activityLogRows=activityLogRows.map(x=>({...x,actor_name:names.get(x.actor_id)||''}));
 }
 const select=$('#logsActionFilter');
 if(select){const current=select.value;const options=[...new Set(activityLogRows.map(x=>x.action).filter(Boolean))].sort();select.innerHTML='<option value="all">Toutes les actions</option>'+options.map(x=>'<option value="'+esc(x)+'">'+esc(x.replace(/_/g,' '))+'</option>').join('');select.value=options.includes(current)?current:'all'}
 activityLogPage=0;renderLogs();
}
$('#logsSearch')?.addEventListener('input',()=>{activityLogPage=0;renderLogs()});
$('#logsActionFilter')?.addEventListener('change',()=>{activityLogPage=0;renderLogs()});
$('#logsDateFrom')?.addEventListener('change',()=>{activityLogPage=0;renderLogs()});
$('#logsDateTo')?.addEventListener('change',()=>{activityLogPage=0;renderLogs()});
$('#logsPrev')?.addEventListener('click',()=>{activityLogPage=Math.max(0,activityLogPage-1);renderLogs()});
$('#logsNext')?.addEventListener('click',()=>{activityLogPage++;renderLogs()});
$('#logsResetFilters')?.addEventListener('click',()=>{['logsSearch','logsDateFrom','logsDateTo'].forEach(id=>{const el=$('#'+id);if(el)el.value=''});if($('#logsActionFilter'))$('#logsActionFilter').value='all';activityLogPage=0;renderLogs()});
$('#logsExport')?.addEventListener('click',()=>{
 const fields=['Date','Utilisateur','Action','Module','Identifiant','Adresse IP','Navigateur','Détails'];
 const csv=[fields,...activityLogRows.map(x=>[x.created_at,x.actor_name||x.actor_id,x.action,x.entity_type,x.entity_id,x.ip_address,x.user_agent,JSON.stringify(x.details||{})])].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
 const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='imbs-journal-activite.csv';a.click();URL.revokeObjectURL(url);
});

/* Gestion des utilisateurs : opérations privilégiées via Edge Function */
async function callUserManagement(payload){
 const {data:{session}}=await db.auth.getSession();
 if(!session?.access_token)throw new Error('Session absente. Reconnectez-vous.');
 const {data,error}=await db.functions.invoke('imbs-user-management',{body:payload,headers:{Authorization:'Bearer '+session.access_token}});
 if(error)throw new Error(data?.error||error.message||'Erreur de gestion des utilisateurs.');
 if(data?.error)throw new Error(data.error);
 return data;
}
let managedUsers=[];
function renderManagedUsers(){
 const box=$('#usersList');if(!box)return;
 const q=String($('#usersSearch')?.value||'').trim().toLowerCase();
 const rows=managedUsers.filter(u=>(u.email+' '+u.full_name).toLowerCase().includes(q));
 $('#usersCount').textContent=managedUsers.length;
 $('#usersActiveCount').textContent=managedUsers.filter(u=>u.active).length;
 $('#usersSuperCount').textContent=managedUsers.filter(u=>u.active&&u.role==='super_admin').length;
 if(!rows.length){box.innerHTML='<p class="text-sm text-slate-500 py-5 text-center">Aucun compte administrateur correspondant.</p>';return}
 box.innerHTML='<table class="w-full text-left text-sm min-w-[760px]"><thead><tr class="border-b text-xs uppercase tracking-wide text-slate-500"><th class="p-3">Utilisateur</th><th class="p-3">Rôle</th><th class="p-3">État</th><th class="p-3">Inscription</th><th class="p-3">Dernière connexion</th><th class="p-3">Sécurité</th></tr></thead><tbody>'+rows.map(u=>'<tr class="border-b align-middle"><td class="p-3"><b>'+esc(u.full_name||'Nom non renseigné')+'</b><p class="text-xs text-slate-500">'+esc(u.email)+'</p>'+(u.email_confirmed?'':'<span class="text-[11px] text-amber-700">E-mail non confirmé</span>')+'</td><td class="p-3"><select class="field user-role min-w-44" data-id="'+esc(u.id)+'" '+(u.id===managedUsers.currentUserId?'disabled':'')+'><option value="editor" '+(u.role==='editor'?'selected':'')+'>Éditeur</option><option value="owner" '+(u.role==='owner'?'selected':'')+'>Propriétaire</option><option value="admin" '+(u.role==='admin'?'selected':'')+'>Administrateur</option><option value="super_admin" '+(u.role==='super_admin'?'selected':'')+'>Super administrateur</option></select></td><td class="p-3"><div class="flex items-center gap-2"><span class="text-xs '+(u.active?'text-emerald-700':'text-slate-500')+'">'+(u.active?'Actif':'Désactivé')+'</span><button type="button" class="user-toggle-active p-2 rounded-lg '+(u.active?'text-amber-600 hover:bg-amber-50':'text-emerald-600 hover:bg-emerald-50')+'" data-id="'+esc(u.id)+'" title="'+(u.active?'Désactiver':'Activer')+'" aria-label="'+(u.active?'Désactiver':'Activer')+'" '+(u.id===managedUsers.currentUserId?'disabled':'')+'><i data-lucide="'+(u.active?'user-x':'user-check')+'" class="w-5 h-5"></i></button></div></td><td class="p-3 text-xs text-slate-500 whitespace-nowrap">'+(u.created_at?new Date(u.created_at).toLocaleDateString('fr-FR'):'—')+'</td><td class="p-3 text-xs text-slate-500 whitespace-nowrap">'+(u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString('fr-FR'):'Jamais connecté')+'</td><td class="p-3"><div class="flex items-center gap-1"><button type="button" class="user-reset-password p-2 rounded-lg text-sky-700 hover:bg-sky-50" data-id="'+esc(u.id)+'" title="Réinitialiser le mot de passe" aria-label="Réinitialiser le mot de passe" '+(u.id===managedUsers.currentUserId?'disabled':'')+'><i data-lucide="key-round" class="w-5 h-5"></i></button><button type="button" class="user-delete p-2 rounded-lg text-red-600 hover:bg-red-50" data-id="'+esc(u.id)+'" title="Supprimer définitivement" aria-label="Supprimer définitivement" '+(u.id===managedUsers.currentUserId?'disabled':'')+'><i data-lucide="trash-2" class="w-5 h-5"></i></button></div></td></tr>').join('')+'</tbody></table>';if(window.lucide)lucide.createIcons();
}
async function loadManagedUsers(){
 const box=$('#usersList');if(!box)return;
 box.innerHTML='<p class="text-sm text-slate-400 py-4">Chargement des comptes…</p>';
 try{
  const result=await callUserManagement({action:'list'});
  const {data:{user}}=await db.auth.getUser();
  managedUsers=result.users||[];managedUsers.currentUserId=user?.id||'';
  renderManagedUsers();
 }catch(error){box.innerHTML='<p class="text-sm text-red-600 py-4">'+esc(error.message)+'</p>'}
}
$('#inviteUserForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,msg=$('#inviteUserMessage'),button=form.querySelector('button[type="submit"]');
 const fd=new FormData(form);button.disabled=true;button.textContent='Envoi…';msg.textContent='Création du compte et envoi de l’invitation…';
 try{await callUserManagement({action:'invite',full_name:String(fd.get('full_name')).trim(),email:String(fd.get('email')).trim(),role:String(fd.get('role'))});form.reset();msg.textContent='Invitation envoyée. Le compte apparaîtra dans la liste après actualisation.';toast('Invitation envoyée.');await loadManagedUsers()}
 catch(error){msg.textContent='Échec : '+error.message;toast('Invitation impossible.')}
 finally{button.disabled=false;button.textContent='Envoyer l’invitation'}
});
/* Modales de confirmation premium — gestion des comptes */
function showAdminConfirm({title='Confirmation',message='',detail='',confirmText='Confirmer',danger=false,requireText=''}){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.className='imbs-confirm-overlay';overlay.innerHTML='<section class="imbs-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="imbsConfirmTitle"><div class="imbs-confirm-icon '+(danger?'is-danger':'is-info')+'"><i data-lucide="'+(danger?'alert-triangle':'shield-check')+'"></i></div><h2 id="imbsConfirmTitle">'+esc(title)+'</h2><p class="imbs-confirm-message">'+esc(message)+'</p>'+(detail?'<div class="imbs-confirm-detail">'+esc(detail)+'</div>':'')+(requireText?'<label class="imbs-confirm-label">Saisissez <b>'+esc(requireText)+'</b> pour confirmer</label><input class="imbs-confirm-input" type="text" autocomplete="off" placeholder="'+esc(requireText)+'">':'')+'<div class="imbs-confirm-actions"><button type="button" class="imbs-confirm-cancel">Annuler</button><button type="button" class="imbs-confirm-accept '+(danger?'is-danger':'')+'">'+esc(confirmText)+'</button></div></section>';
  document.body.appendChild(overlay);if(window.lucide)lucide.createIcons();
  const input=overlay.querySelector('.imbs-confirm-input'),accept=overlay.querySelector('.imbs-confirm-accept');
  const close=value=>{document.removeEventListener('keydown',onKey);overlay.remove();resolve(value)};
  const onKey=event=>{if(event.key==='Escape')close(false);if(event.key==='Enter'&&(!input||document.activeElement===input)&&(!requireText||input.value.trim()===requireText))close(true)};
  overlay.addEventListener('click',event=>{if(event.target===overlay)close(false)});
  overlay.querySelector('.imbs-confirm-cancel').addEventListener('click',()=>close(false));
  accept.addEventListener('click',()=>{if(requireText&&input.value.trim()!==requireText){input.classList.add('is-invalid');input.focus();return}close(true)});
  input?.addEventListener('input',()=>input.classList.remove('is-invalid'));
  document.addEventListener('keydown',onKey);setTimeout(()=>input?input.focus():accept.focus(),40);
 });
}
$('#usersList')?.addEventListener('click',async e=>{
 const button=e.target.closest('.user-reset-password,.user-toggle-active,.user-delete');if(!button)return;
 const user=managedUsers.find(x=>x.id===button.dataset.id);if(!user)return;
 if(button.classList.contains('user-reset-password')){
  if(!await showAdminConfirm({title:'Réinitialiser le mot de passe ?',message:'Un lien sécurisé sera envoyé à '+user.email+'.',detail:'L’utilisateur devra suivre ce lien pour définir un nouveau mot de passe.',confirmText:'Envoyer le lien'}))return;
  button.disabled=true;try{await callUserManagement({action:'reset_password',user_id:user.id});toast('Lien de réinitialisation envoyé à '+user.email+'.')}catch(error){toast('Réinitialisation impossible : '+error.message)}finally{button.disabled=false}return;
 }
 if(button.classList.contains('user-toggle-active')){
  const active=!user.active;const warning=active?'L’utilisateur pourra de nouveau accéder à l’administration.':'L’utilisateur perdra immédiatement son accès à l’administration.';
  if(!await showAdminConfirm({title:active?'Activer ce compte ?':'Désactiver ce compte ?',message:user.email,detail:warning,confirmText:active?'Activer le compte':'Désactiver le compte',danger:!active}))return;
  button.disabled=true;try{await callUserManagement({action:'update',user_id:user.id,active});toast(active?'Compte activé.':'Compte désactivé.');await loadManagedUsers()}catch(error){toast('Opération refusée : '+error.message);await loadManagedUsers()}return;
 }
 if(button.classList.contains('user-delete')){
  if(!await showAdminConfirm({title:'Supprimer définitivement ?',message:user.email,detail:'Le compte et son accès seront supprimés. Cette opération est irréversible.',confirmText:'Supprimer définitivement',danger:true,requireText:'SUPPRIMER'}))return;
  button.disabled=true;try{await callUserManagement({action:'delete',user_id:user.id});toast('Compte supprimé.');await loadManagedUsers()}catch(error){toast('Suppression impossible : '+error.message);button.disabled=false}
 }
});
$('#usersList')?.addEventListener('change',async e=>{
 const control=e.target.closest('.user-role');if(!control)return;
 const user=managedUsers.find(x=>x.id===control.dataset.id);if(!user)return;
 const payload={action:'update',user_id:user.id};
 if(control.classList.contains('user-role'))payload.role=control.value;
 else payload.active=control.checked;
 control.disabled=true;
 try{await callUserManagement(payload);toast('Autorisations mises à jour.');await loadManagedUsers()}
 catch(error){toast('Modification refusée : '+error.message);await loadManagedUsers()}
});
$('#usersSearch')?.addEventListener('input',renderManagedUsers);
$('#reloadUsers')?.addEventListener('click',loadManagedUsers);

/* Paramètres du site : édition JSON, recherche et sécurité du compte */
async function loadSiteSettings(){
 const box=$('#siteSettingsList');if(!box)return;
 box.innerHTML='<p class="text-sm text-slate-400">Chargement des paramètres…</p>';
 const {data,error}=await db.from('site_settings').select('setting_key,setting_value,updated_at').not('setting_key','like','private.%').order('setting_key');
 if(error){box.innerHTML='<p class="text-sm text-red-600">Impossible de charger les paramètres : '+esc(error.message)+'</p>';return}
 const rows=data||[];box.dataset.rows=JSON.stringify(rows);
 const social=rows.find(row=>row.setting_key==='social_links')?.setting_value||{};
 const socialForm=$('#socialLinksForm');
 if(socialForm)for(const field of ['facebook','instagram','linkedin','youtube','tiktok','whatsapp'])socialForm.elements[field].value=typeof social[field]==='string'?social[field]:'';
 renderSiteSettings(rows);
}
function renderSiteSettings(rows){
 const box=$('#siteSettingsList');if(!box)return;
 const query=String($('#siteSettingsSearch')?.value||'').trim().toLowerCase();
 const filtered=rows.filter(s=>String(s.setting_key).toLowerCase().includes(query));
 box.innerHTML=filtered.map(s=>{
  const raw=JSON.stringify(s.setting_value);
  return '<article class="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition-colors"><div class="min-w-0 flex-1"><b class="text-sm text-slate-800">'+esc(s.setting_key)+'</b><pre class="text-xs text-slate-500 whitespace-pre-wrap break-all mt-1">'+esc(JSON.stringify(s.setting_value,null,2))+'</pre><p class="text-[11px] text-slate-400 mt-2">Mis à jour : '+(s.updated_at?new Date(s.updated_at).toLocaleString('fr-FR'):'Date non disponible')+'</p></div><button type="button" class="btn btn-light edit-setting shrink-0" data-key="'+esc(s.setting_key)+'" data-value="'+esc(raw)+'">Modifier</button></article>';
 }).join('')||'<p class="text-sm text-slate-500 py-3">'+(rows.length?'Aucun résultat pour cette recherche.':'Aucun paramètre public enregistré.')+'</p>';
}
$('#siteSettingForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,fd=new FormData(form),key=String(fd.get('setting_key')||'').trim();let value;
 try{value=JSON.parse(fd.get('setting_value'))}catch{toast('La valeur doit être un JSON valide.');return}
 if(!key||key.startsWith('private.')){toast('Cette clé ne peut pas être enregistrée.');return}
 const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Enregistrement…';
 const {error}=await db.from('site_settings').upsert({setting_key:key,setting_value:value,updated_at:new Date().toISOString()},{onConflict:'setting_key'});
 button.disabled=false;button.textContent='Enregistrer le paramètre';
 if(error){toast('Erreur : '+error.message);return}
 form.reset();toast('Paramètre enregistré.');await loadSiteSettings();
});
$('#siteSettingsList')?.addEventListener('click',e=>{
 const b=e.target.closest('.edit-setting');if(!b)return;
 const form=$('#siteSettingForm');form.elements.setting_key.value=b.dataset.key;
 try{form.elements.setting_value.value=JSON.stringify(JSON.parse(b.dataset.value),null,2)}catch{form.elements.setting_value.value=b.dataset.value}
 form.scrollIntoView({behavior:'smooth',block:'center'});form.elements.setting_value.focus();
});
$('#siteSettingsSearch')?.addEventListener('input',()=>{
 try{renderSiteSettings(JSON.parse($('#siteSettingsList').dataset.rows||'[]'))}catch{}
});
$('#cancelSiteSetting')?.addEventListener('click',()=>$('#siteSettingForm')?.reset());
$('#reloadSiteSettings')?.addEventListener('click',loadSiteSettings);

$('#socialLinksForm')?.addEventListener('submit',async e=>{
 e.preventDefault();
 const form=e.currentTarget,status=$('#socialLinksStatus'),button=form.querySelector('button[type="submit"]');
 const links={};
 for(const field of ['facebook','instagram','linkedin','youtube','tiktok','whatsapp']){
  const value=String(form.elements[field].value||'').trim();
  if(!value){links[field]='';continue}
  try{const url=new URL(value);if(url.protocol!=='https:')throw new Error();links[field]=url.href}
  catch{status.textContent='Lien invalide pour '+field+'. Utilisez une adresse HTTPS complète.';form.elements[field].focus();return}
 }
 button.disabled=true;button.textContent='Enregistrement…';status.textContent='Sauvegarde en cours…';
 try{
  const {error}=await db.from('site_settings').upsert({setting_key:'social_links',setting_value:links,updated_at:new Date().toISOString()},{onConflict:'setting_key'});
  if(error)throw error;
  status.textContent='Réseaux sociaux enregistrés. Le site public affichera uniquement les liens renseignés.';
  toast('Réseaux sociaux mis à jour.');
  await loadSiteSettings();
 }catch(error){status.textContent='Erreur : '+error.message;toast('Échec de l’enregistrement des réseaux sociaux.')}
 finally{button.disabled=false;button.textContent='Enregistrer les réseaux sociaux'}
});

$('#settingsPasswordForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,msg=$('#settingsPasswordMessage');
 const password=form.elements.password.value,confirmation=form.elements.confirmPassword.value;
 if(password.length<12){msg.textContent='Le mot de passe doit contenir au moins 12 caractères.';return}
 if(password!==confirmation){msg.textContent='Les deux mots de passe ne correspondent pas.';return}
 const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Mise à jour…';msg.textContent='Vérification et mise à jour du mot de passe…';
 try{const {error}=await db.auth.updateUser({password});if(error)throw error;form.reset();msg.textContent='Mot de passe mis à jour avec succès.';toast('Mot de passe modifié.')}
 catch(error){msg.textContent='Échec de la mise à jour : '+(error.message||'erreur inconnue')}
 finally{button.disabled=false;button.textContent='Mettre à jour le mot de passe'}
});
const lazyAdminViews=new Set();
function loadAdminViewOnce(view){if(lazyAdminViews.has(view))return;const loaders={quotes:loadQuotes,projects:loadProjects,content:loadContent};const loader=loaders[view];if(!loader)return;lazyAdminViews.add(view);Promise.resolve(loader()).catch(error=>{lazyAdminViews.delete(view);console.error('Chargement du module '+view+':',error)})}
const oldNavigate=navigate;
navigate=function(view){if(view==='users'&&currentAdminRole!=='super_admin'){toast('Accès réservé au super administrateur.');return}oldNavigate(view);loadAdminViewOnce(view);if(view==='settings')loadSiteSettings();if(view==='users')loadManagedUsers()};
$('#quotesTable')?.addEventListener('click',async e=>{
 const b=e.target.closest('.quote-note');if(!b)return;
 const note=prompt('Note interne concernant cette demande :');if(!note||!note.trim())return;
 const user=(await db.auth.getUser()).data.user;
 const {error}=await db.from('quote_messages').insert({quote_request_id:b.dataset.id,author_id:user?.id||null,message:note.trim(),internal_note:true});
 toast(error?error.message:'Note interne enregistrée');
});

/* Menu latéral responsive : tiroir mobile et fermeture après navigation */
const sidebar=$('#adminSidebar'),backdrop=$('#sidebarBackdrop'),openSidebar=$('#openSidebar'),closeSidebar=$('#closeSidebar');
function setSidebarOpen(open){
 if(!sidebar||!backdrop)return;
 sidebar.classList.toggle('-translate-x-full',!open);
 backdrop.classList.toggle('hidden',!open);
 document.body.classList.toggle('sidebar-open',open);
 openSidebar?.setAttribute('aria-expanded',String(open));
}
openSidebar?.addEventListener('click',()=>setSidebarOpen(true));
closeSidebar?.addEventListener('click',()=>setSidebarOpen(false));
backdrop?.addEventListener('click',()=>setSidebarOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')setSidebarOpen(false)});
window.addEventListener('resize',()=>{if(window.innerWidth>=1024)setSidebarOpen(false)});
const priorNavigate=navigate;
navigate=function(view){priorNavigate(view);setSidebarOpen(false)};

/* IMBS AI Assistant — échanges via Edge Function sécurisée */
let aiConversation=[];
function renderAiConversation(){
 const modalOpen=$('#aiConversationModal')&&!$('#aiConversationModal').hidden;
 const box=modalOpen?$('#aiModalMessages'):$('#aiChatMessages');if(!box)return;
 const welcome=modalOpen?'<div class="ai-modal-welcome"><b>Bonjour !</b><p>Je peux vous aider à rédiger une actualité, préparer une réponse client, analyser une demande ou synthétiser des informations de gestion.</p><p class="text-xs text-slate-500 mt-2">Je ne modifie ni ne publie aucune donnée sans validation explicite.</p></div>':'';
 box.innerHTML=welcome+aiConversation.map(m=>'<div class="'+(modalOpen?'ai-modal-msg '+m.role:'flex '+(m.role==='user'?'justify-end':'justify-start'))+'"><div class="'+(modalOpen?'':'max-w-[92%] rounded-xl border p-3 text-sm whitespace-pre-wrap '+(m.role==='user'?'bg-slate-100 text-slate-800':'bg-white text-slate-700'))+'">'+esc(m.content)+'</div></div>').join('');
 box.scrollTop=box.scrollHeight;
}
async function sendAiMessage(prompt){
 const modalOpen=$('#aiConversationModal')&&!$('#aiConversationModal').hidden;
 const input=modalOpen?$('#aiModalInput'):$('#aiChatInput'),button=modalOpen?$('#aiModalSend'):$('#aiSendButton'),status=modalOpen?$('#aiModalStatus'):$('#aiChatStatus');
 const message=String(prompt||'').trim();if(!message||button?.disabled)return;
 aiConversation.push({role:'user',content:message});renderAiConversation();if(input)input.value='';
 if(button){button.disabled=true;button.textContent='Réponse…'}if(status)status.textContent='IMBS AI prépare une réponse…';
 try{
  const {data:{session}}=await db.auth.getSession();
  if(!session?.access_token)throw new Error('Session expirée. Reconnectez-vous.');
  const {data,error}=await db.functions.invoke('imbs-ai-assistant',{body:{messages:aiConversation.slice(-12)},headers:{Authorization:'Bearer '+session.access_token}});
  if(error){let detail='';try{const response=error.context;if(response&&typeof response.clone==='function'){const payload=await response.clone().json();detail=payload?.error||payload?.message||'';const d=payload?.diagnostic;if(d&&typeof d==='object')detail+='\\nDiagnostic OpenAI : HTTP '+(d.http_status||'?')+' | code '+(d.code||'?')+' | type '+(d.type||'?')+(d.request_id?' | request_id '+d.request_id:'')}}catch{}throw new Error(detail||data?.error||error.message||'Le service IA est indisponible.');}
  if(data?.error)throw new Error(data.error);
  aiConversation.push({role:'assistant',content:String(data.reply||'Je n’ai pas pu produire de réponse.')});
  if($('#aiServiceState'))$('#aiServiceState').textContent='Service connecté';
  if(status)status.textContent='Réponse générée. Vérifiez les propositions avant toute utilisation.';
 }catch(error){
  aiConversation.push({role:'assistant',content:'Le service IA n’est pas encore opérationnel : '+error.message});
  if($('#aiServiceState'))$('#aiServiceState').textContent='Configuration requise';
  if(status)status.textContent='Vérifiez la configuration du service auprès du super administrateur.';
 }finally{renderAiConversation();if(button){button.disabled=false;button.innerHTML=modalOpen?'<i data-lucide="send"></i>':'<i data-lucide="send" class="w-4 h-4 inline mr-1"></i>Envoyer';if(window.lucide)lucide.createIcons()}}
}
$('#aiChatForm')?.addEventListener('submit',e=>{e.preventDefault();sendAiMessage($('#aiChatInput')?.value)});
$('#aiModalForm')?.addEventListener('submit',e=>{e.preventDefault();sendAiMessage($('#aiModalInput')?.value)});
const aiModal=$('#aiConversationModal');
function closeAiModal(){if(aiModal)aiModal.hidden=true;document.body.classList.remove('overflow-hidden')}
function openAiModal(){if(aiModal){aiModal.hidden=false;document.body.classList.add('overflow-hidden');renderAiConversation();setTimeout(()=>$('#aiModalInput')?.focus(),50);if(window.lucide)lucide.createIcons()}}
$('#aiFloatingButton')?.addEventListener('click',openAiModal);
$('#aiModalClose')?.addEventListener('click',closeAiModal);
aiModal?.querySelectorAll('[data-ai-close]').forEach(el=>el.addEventListener('click',closeAiModal));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&aiModal&&!aiModal.hidden)closeAiModal()});
$('#aiModalClear')?.addEventListener('click',()=>{aiConversation=[];renderAiConversation();$('#aiModalStatus').textContent='Nouvelle conversation.'});
aiModal?.querySelectorAll('.ai-modal-prompt').forEach(b=>b.addEventListener('click',()=>sendAiMessage(b.dataset.prompt)));
document.querySelectorAll('.ai-prompt').forEach(b=>b.addEventListener('click',()=>sendAiMessage(b.dataset.prompt)));
$('#clearAiChat')?.addEventListener('click',()=>{aiConversation=[];renderAiConversation();$('#aiChatStatus').textContent='Nouvelle conversation.'});


/* Recherche rapide des rubriques et météo actuelle de Conakry */
const adminSearchInput=$('#adminGlobalSearch'),adminSearchResults=$('#adminSearchResults');
function closeAdminSearch(){adminSearchResults?.classList.add('hidden-view');adminSearchInput?.setAttribute('aria-expanded','false')}
function renderAdminSearch(){
 if(!adminSearchInput||!adminSearchResults)return;
 const query=adminSearchInput.value.trim().toLocaleLowerCase('fr');
 if(!query){closeAdminSearch();return}
 const items=[...document.querySelectorAll('.navitem[data-view]')].map(b=>({view:b.dataset.view,label:b.innerText.trim().replace(/\s+/g,' '),icon:b.querySelector('[data-lucide]')?.getAttribute('data-lucide')||'folder'})).filter(x=>x.label.toLocaleLowerCase('fr').includes(query));
 adminSearchResults.innerHTML=items.length?items.map((x,i)=>'<button type="button" class="admin-search-result" role="option" data-search-view="'+x.view+'"><i data-lucide="'+x.icon+'"></i><span>'+x.label.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</span><span class="ml-auto text-[10px] text-slate-400">Ouvrir</span></button>').join(''):'<div class="admin-search-empty">Aucune rubrique ne correspond à « '+query.replace(/[&<>"]/g,'')+' ».</div>';
 adminSearchResults.classList.remove('hidden-view');adminSearchInput.setAttribute('aria-expanded','true');lucide.createIcons();
}
adminSearchInput?.addEventListener('input',renderAdminSearch);
adminSearchInput?.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAdminSearch();adminSearchInput.blur()}if(e.key==='Enter'){const first=adminSearchResults?.querySelector('[data-search-view]');if(first){navigate(first.dataset.searchView);closeAdminSearch();adminSearchInput.value=''}}if(e.key==='ArrowDown'){e.preventDefault();adminSearchResults?.querySelector('[data-search-view]')?.focus()}});
adminSearchResults?.addEventListener('click',e=>{const b=e.target.closest('[data-search-view]');if(!b)return;navigate(b.dataset.searchView);closeAdminSearch();adminSearchInput.value=''});
document.addEventListener('click',e=>{if(!e.target.closest('.admin-global-search'))closeAdminSearch()});
const weatherLabels={0:['Ciel dégagé','☀️'],1:['Peu nuageux','🌤️'],2:['Partiellement nuageux','⛅'],3:['Couvert','☁️'],45:['Brouillard','🌫️'],48:['Brouillard givrant','🌫️'],51:['Bruine légère','🌦️'],53:['Bruine','🌦️'],55:['Bruine forte','🌧️'],61:['Pluie légère','🌦️'],63:['Pluie','🌧️'],65:['Forte pluie','🌧️'],71:['Neige légère','🌨️'],73:['Neige','🌨️'],75:['Forte neige','🌨️'],80:['Averses légères','🌦️'],81:['Averses','🌧️'],82:['Fortes averses','⛈️'],95:['Orage','⛈️'],96:['Orage et grêle','⛈️'],99:['Orage violent','⛈️']};
async function updateAdminWeather(){
 const temp=$('#weatherTemperature'),desc=$('#weatherDescription'),symbol=document.querySelector('#adminWeather .weather-symbol');
 if(!temp||!desc||!symbol)return;
 try{
  const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude=9.6412&longitude=-13.5784&current=temperature_2m,weather_code&timezone=Africa%2FConakry');
  if(!response.ok)throw new Error('Météo indisponible');
  const data=await response.json(),current=data.current,weather=weatherLabels[current.weather_code]||['Conditions variables','🌤️'];
  temp.textContent=Math.round(current.temperature_2m)+'°C';desc.textContent=weather[0];symbol.textContent=weather[1];
 }catch(error){desc.textContent='Indisponible';symbol.textContent='—';console.warn('Météo IMBS:',error)}
}
updateAdminWeather();setInterval(updateAdminWeather,5*60*1000);
