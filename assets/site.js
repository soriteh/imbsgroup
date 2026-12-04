import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const heroScopes=['en Guinée','en Afrique','partout dans le monde'];
function startHeroScopeAnimation(element){
 if(!element||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let index=0;
 window.setInterval(()=>{element.classList.add('is-changing');window.setTimeout(()=>{index=(index+1)%heroScopes.length;element.textContent=heroScopes[index];element.classList.remove('is-changing')},360)},2800);
}
const form=document.getElementById('contactForm');
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
form?.addEventListener('submit',async e=>{
 e.preventDefault();const button=form.querySelector('button[type="submit"]');const original=button.innerHTML;button.disabled=true;button.textContent='Envoi en cours…';
 const d=new FormData(form);const payload={full_name:String(d.get('name')).trim(),phone:String(d.get('phone')).trim(),email:String(d.get('email')).trim()||null,service:String(d.get('service')).trim(),message:String(d.get('message')).trim()};
 const {error}=await supabase.from('quote_requests').insert(payload);
 if(error){button.disabled=false;button.innerHTML=original;alert("Votre demande n'a pas pu être enregistrée. Veuillez réessayer ou nous contacter par téléphone. ("+error.message+")");return}
 form.reset();button.disabled=false;button.innerHTML=original;alert('Votre demande a bien été transmise à IMBS GROUP. Notre équipe vous recontactera.');
});
async function showProjects(){const root=document.getElementById('publicProjects');if(!root)return;const {data,error}=await supabase.from('site_projects').select('title,category,description,image_url,location').eq('published',true).order('created_at',{ascending:false}).limit(9);if(error){root.innerHTML='<p class="text-slate-500">Les réalisations seront bientôt disponibles.</p>';return}if(!data?.length){root.innerHTML='<p class="text-slate-500">Nos réalisations seront publiées prochainement.</p>';return}root.innerHTML=data.map(p=>'<article class="border border-slate-200 rounded-sm overflow-hidden shadow-sm"><img src="'+clean(p.image_url||'https://placehold.co/800x500?text=IMBS+GROUP')+'" alt="'+clean(p.title)+'" loading="lazy" class="w-full h-56 object-cover"><div class="p-6"><p class="text-xs font-bold uppercase tracking-widest text-imbs-blue">'+clean(p.category||'Projet IMBS GROUP')+'</p><h3 class="text-xl font-extrabold text-imbs-navy mt-2">'+clean(p.title)+'</h3><p class="text-sm text-slate-600 leading-relaxed mt-3">'+clean(p.description||'')+'</p>'+(p.location?'<p class="text-xs text-slate-500 mt-4">📍 '+clean(p.location)+'</p>':'')+'</div></article>').join('')}
showProjects();
/* Chargement des textes administrables depuis Supabase */
async function loadHomepageContent(){
 const {data,error}=await supabase.from('site_content').select('content_value').eq('content_key','homepage').maybeSingle();
 if(error||!data?.content_value)return;
 const c=data.content_value;
 const setText=(selector,value)=>{const el=document.querySelector(selector);if(el&&typeof value==='string'&&value.trim())el.textContent=value};
 setText('.hero-content .section-kicker',c.hero_kicker);
 const heroHeading=document.querySelector('.hero-content h1');
 if(heroHeading){
  const rawTitle=(c.hero_title||'Votre partenaire multi-service').trim().replace(/[.\\s]+$/,'');
  const base=rawTitle.replace(/\\s+(?:en Guinée|en Afrique|partout dans le monde)$/i,'');
  const words=base.split(/\\s+/);
  const firstLine=words.length>2?words.slice(0,2).join(' '):'Votre partenaire';
  const secondLine=words.length>2?words.slice(2).join(' '):'multi-service';
  const lineOne=document.createElement('span');lineOne.className='block';lineOne.textContent=firstLine;
  const lineTwo=document.createElement('span');lineTwo.className='block';
  const baseText=document.createElement('span');baseText.className='text-amber-300';baseText.textContent=secondLine;
  const scope=heroHeading.querySelector('#heroScope')||document.createElement('span');
  scope.id='heroScope';scope.className='hero-scope-word';scope.setAttribute('aria-live','polite');
  scope.textContent='en Guinée';
  lineTwo.append(baseText,document.createTextNode(' '),scope,document.createTextNode('.'));
  heroHeading.replaceChildren(lineOne,lineTwo);
  startHeroScopeAnimation(scope);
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
 if(contactGroups[2]&&c.emails){const box=contactGroups[2].querySelector('div.mt-1');if(box)box.innerHTML=String(c.emails).split(/\\r?\\n/).filter(Boolean).map(m=>'<p><a href="mailto:'+clean(m)+'">'+clean(m)+'</a></p>').join('')}
 setText('footer .text-xs.text-slate-400.mt-1',c.footer_slogan);
}
loadHomepageContent();
