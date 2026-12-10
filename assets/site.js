import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const heroScopes=['en Guinée','en Afrique','partout dans le monde'];
/* Le cycle est lancé depuis index.html pour ne pas dépendre du chargement de Supabase. */
const form=document.getElementById('contactForm');
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
form?.addEventListener('submit',async e=>{
 e.preventDefault();
 const button=form.querySelector('button[type="submit"]');
 const original=button?.innerHTML||'Envoyer la demande';
 if(button){button.disabled=true;button.textContent='Envoi en cours…'}
 try{
  const d=new FormData(form);
  const payload={full_name:String(d.get('name')||'').trim(),phone:String(d.get('phone')||'').trim(),email:String(d.get('email')||'').trim()||null,service:String(d.get('service')||'').trim(),message:String(d.get('message')||'').trim()};
  const {error}=await supabase.from('quote_requests').insert(payload);
  if(error)throw error;
  form.reset();
  alert('Votre demande a bien été transmise à IMBS GROUP. Notre équipe vous recontactera.');
 }catch(error){
  console.error('Envoi du formulaire de contact IMBS impossible:',error);
  alert("Votre demande n'a pas pu être enregistrée. Veuillez réessayer ou nous contacter par téléphone.");
 }finally{
  if(button){button.disabled=false;button.innerHTML=original}
 }
});
let publicProjectRows=[];
let visibleProjectCount=6;
function renderPublicProjects(){
 const root=document.getElementById('publicProjects');if(!root)return;
 const visible=publicProjectRows.slice(0,visibleProjectCount);
 root.innerHTML=visible.map((p,index)=>'<article class="service-card reveal visible border border-slate-200 rounded-sm overflow-hidden shadow-sm" style="transition-delay:'+((index%3)*80)+'ms"><img src="'+clean(p.image_url||'https://placehold.co/800x500?text=IMBS+GROUP')+'" alt="'+clean(p.title)+'" loading="lazy" class="w-full h-56 object-cover"><div class="p-6"><span class="inline-flex mb-3 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900">Projet de démonstration</span><p class="text-xs font-bold uppercase tracking-widest text-imbs-blue">'+clean(p.category||'Projet IMBS GROUP')+'</p><h3 class="text-xl font-extrabold text-imbs-navy mt-2">'+clean(p.title)+'</h3><p class="text-sm text-slate-600 leading-relaxed mt-3">'+clean(p.description||'')+'</p>'+(p.location?'<p class="text-xs text-slate-500 mt-4">📍 '+clean(p.location)+'</p>':'')+'</div></article>').join('');
 let controls=document.getElementById('projectsLoadMore');
 if(!controls){controls=document.createElement('div');controls.id='projectsLoadMore';controls.className='mt-10 text-center';root.insertAdjacentElement('afterend',controls)}
 const remaining=publicProjectRows.length-visible.length;
 controls.innerHTML=remaining>0?'<button type="button" id="loadMoreProjects" class="inline-flex items-center gap-3 bg-imbs-navy hover:bg-imbs-blue text-white px-7 py-4 font-bold transition">Voir plus de réalisations <span aria-hidden="true">↓</span></button><p class="mt-3 text-xs text-slate-500">'+visible.length+' projet(s) affiché(s) sur '+publicProjectRows.length+'</p>':'<p class="text-xs text-slate-500">'+publicProjectRows.length+' réalisation(s) au total</p>';
 document.getElementById('loadMoreProjects')?.addEventListener('click',()=>{visibleProjectCount+=6;renderPublicProjects()});
}
async function showProjects(){
 const root=document.getElementById('publicProjects');if(!root)return;
 const {data,error}=await supabase.from('site_projects').select('title,category,description,image_url,location,created_at').eq('published',true).order('created_at',{ascending:false});
 if(error){root.innerHTML='<p class="text-slate-500">Les réalisations seront bientôt disponibles.</p>';return}
 publicProjectRows=data||[];
 if(!publicProjectRows.length){root.innerHTML='<p class="text-slate-500">Nos réalisations seront publiées prochainement.</p>';return}
 visibleProjectCount=6;renderPublicProjects();
}
showProjects();
async function showNews(){
 const root=document.getElementById('publicNews');if(!root)return;
 const {data,error}=await supabase.from('articles').select('title,slug,excerpt,body,cover_image_url,published_at').eq('status','published').order('published_at',{ascending:false}).limit(6);
 if(error){root.innerHTML='<p class="text-slate-500">Les actualités ne sont pas disponibles pour le moment.</p>';return}
 if(!data?.length){root.innerHTML='<p class="text-slate-500">Aucune actualité publiée pour le moment.</p>';return}
 root.innerHTML=data.map((article,index)=>{
  const summary=article.excerpt||String(article.body||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,180);
  const date=article.published_at?new Date(article.published_at).toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}):'';
  const href='article.html?slug='+encodeURIComponent(article.slug||'');
  return '<article class="article-card bg-white border border-slate-200 rounded-sm overflow-hidden shadow-sm" style="transition-delay:'+((index%3)*110)+'ms"><a href="'+href+'" class="block"><div class="article-media"><img src="'+clean(article.cover_image_url||'https://placehold.co/900x560?text=IMBS+GROUP')+'" alt="'+clean(article.title)+'" loading="lazy" class="w-full h-52 object-cover"></div><div class="article-content p-6">'+(date?'<p class="text-xs font-bold uppercase tracking-wider text-imbs-blue">'+clean(date)+'</p>':'')+'<h3 class="article-title text-xl font-extrabold text-imbs-navy mt-2">'+clean(article.title)+'</h3><p class="text-sm text-slate-600 leading-relaxed mt-3">'+clean(summary)+'</p><span class="article-link mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-imbs-blue">Lire l’article <span aria-hidden="true">→</span></span></div></a></article>';
 }).join('');
 /* Les cartes d’actualités ne dépendent pas de l’observateur d’animation : elles restent visibles même si l’API d’intersection est indisponible sur mobile. */
}
showNews();

/* Chargement des textes administrables depuis Supabase */
async function loadHomepageContent(){
 const {data,error}=await supabase.from('site_content').select('content_value').eq('content_key','homepage').maybeSingle();
 if(error||!data?.content_value)return;
 const c=data.content_value;
 if(c.hero_image_url){const hero=document.querySelector('#accueil');if(hero)hero.style.backgroundImage='linear-gradient(90deg,rgba(5,25,45,.91),rgba(5,25,45,.72) 48%,rgba(5,25,45,.28)),url("'+String(c.hero_image_url).replace(/["\\\\]/g,'')+'")'}
 if(c.about_image_url){const about=document.querySelector('#apropos img');if(about)about.src=c.about_image_url}

 const setText=(selector,value)=>{const el=document.querySelector(selector);if(el&&typeof value==='string'&&value.trim())el.textContent=value};
 setText('.hero-content .section-kicker',c.hero_kicker);
 const heroHeading=document.querySelector('.hero-content h1');
 if(heroHeading){
  const rawTitle=(c.hero_title||'Votre partenaire multi-service').trim().replace(/[.\s]+$/,'');
  const base=rawTitle.replace(/\s+(?:en Guinée|en Afrique|partout dans le monde)$/i,'');
  const phrase=base.replace(/(?:\s*multi[- ]service)+$/i,'').trim()||'Votre partenaire';
  const lineOne=document.createElement('span');lineOne.className='block';
  const lineTwo=document.createElement('span');lineTwo.className='block whitespace-nowrap text-[clamp(1.1rem,3.2vw,2.75rem)]';
  lineOne.textContent=phrase+' ';
  const prefix=document.createElement('span');prefix.className='hero-prefix';prefix.style.color='#ffffff';prefix.textContent='multi-';
  lineOne.append(prefix);
  const scope=heroHeading.querySelector('#heroScope')||document.createElement('span');
  scope.id='heroScope';scope.className='hero-scope-word text-amber-300';scope.setAttribute('aria-live','polite');
  scope.textContent=heroScopes[0];
  lineTwo.append(document.createTextNode('service '),scope,document.createTextNode('.'));
  heroHeading.replaceChildren(lineOne,lineTwo);
  window.startHeroScopeAnimation?.(scope);
 }
 setText('.hero-content > p.mt-7',c.hero_description);
 setText('.hero-content a[href="#domaines"]',c.hero_primary);
 setText('.hero-content a[href="#contact"]',c.hero_secondary);
 setText('#domaines .section-kicker',c.domains_kicker);
 setText('#domaines h2',c.domains_title);
 setText('#domaines .max-w-2xl > p:last-child',c.domains_description);
 if(Array.isArray(c.domains)&&c.domains.length){
  const cards=document.querySelectorAll('#domaines .grid > article.service-card');
  c.domains.slice(0,8).forEach((d,i)=>{const card=cards[i];if(!card)return;const title=card.querySelector('h3'),desc=card.querySelector('p');if(title&&d.title)title.textContent=d.title;if(desc&&d.description)desc.textContent=d.description;});
  const select=document.querySelector('#contactForm select[name="service"]');
  if(select){const selected=select.value;select.innerHTML='<option value="">Sélectionner un domaine</option>'+c.domains.slice(0,8).map(d=>'<option>'+clean(d.title)+'</option>').join('')+'<option>Autre demande</option>';select.value=selected;}
 }
 setText('#apropos .section-kicker',c.about_kicker);
 setText('#apropos h2',c.about_title);
 const aboutPs=document.querySelectorAll('#apropos [class~="lg:pl-5"] > p.leading-8');
 if(aboutPs[0]&&c.about_paragraph1)aboutPs[0].textContent=c.about_paragraph1;
 if(aboutPs[1]&&c.about_paragraph2)aboutPs[1].textContent=c.about_paragraph2;
 setText('#apropos .absolute p.mt-2',c.about_commitment);
 setText('#realisations .section-kicker',c.projects_kicker);
 setText('#realisations h2',c.projects_title);
 setText('#realisations .max-w-2xl > p:last-child',c.projects_description);
 setText('main > section.bg-imbs-navy .section-kicker',c.cta_kicker);
 setText('main > section.bg-imbs-navy h2',c.cta_title);
 setText('#contact .section-kicker',c.contact_kicker);
 setText('#contact h2',c.contact_title);
 setText('#contact .max-w-2xl > p:last-child',c.contact_description);
 const contactGroups=document.querySelectorAll('#contact .reveal.space-y-7 > div');
 if(contactGroups[0]&&c.address){const p=contactGroups[0].querySelector('p');if(p)p.textContent=c.address}
 if(contactGroups[1]&&c.phones){const box=contactGroups[1].querySelector('div.mt-1');if(box)box.innerHTML=String(c.phones) .split(/\r?\n/).filter(Boolean).map(n=>'<p><a href="tel:'+n.replace(/[^+0-9]/g,'')+'">'+clean(n)+'</a></p>').join('')}
 if(contactGroups[2]&&c.emails){const box=contactGroups[2].querySelector('div.mt-1');if(box)box.innerHTML=String(c.emails).split(/\r?\n/).filter(Boolean).map(m=>'<p><a href="mailto:'+clean(m)+'">'+clean(m)+'</a></p>').join('')}
 setText('footer .text-xs.text-slate-400.mt-1',c.footer_slogan);
}

/* Liens des réseaux sociaux administrés depuis le tableau de bord */
async function loadSocialLinks(){
 const footer=document.querySelector('footer .max-w-7xl');
 if(!footer)return;
 let holder=footer.querySelector('#imbsSocialLinks');
 if(!holder){holder=document.createElement('div');holder.id='imbsSocialLinks';holder.className='flex flex-wrap items-center gap-2';const nav=footer.children[1];if(nav)nav.insertAdjacentElement('afterend',holder);else footer.append(holder)}
 try{
  const {data,error}=await supabase.from('site_settings').select('setting_value').eq('setting_key','social_links').maybeSingle();
  if(error)throw error;
  const links=data?.setting_value||{};
  const platforms=[['facebook','Facebook','f'],['instagram','Instagram','ig'],['linkedin','LinkedIn','in'],['youtube','YouTube','▶'],['tiktok','TikTok','♪'],['whatsapp','WhatsApp','wa']];
  const items=platforms.filter(([key])=>typeof links[key]==='string'&&links[key].trim()).map(([key,label,mark])=>{
   try{const url=new URL(links[key]);if(url.protocol!=='https:')return '';return '<a href="'+url.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" target="_blank" rel="noopener noreferrer" aria-label="'+label+'" title="'+label+'" class="w-9 h-9 rounded-full border border-white/20 text-white hover:bg-white/15 flex items-center justify-center text-xs font-bold transition">'+mark+'</a>'}catch{return ''}
  }).join('');
  holder.innerHTML=items;
  holder.classList.toggle('hidden',!items);
 }catch(error){console.warn('Chargement des réseaux sociaux IMBS:',error);holder.classList.add('hidden')}
}
loadSocialLinks();

loadHomepageContent();
