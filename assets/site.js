import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase-config.js';
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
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