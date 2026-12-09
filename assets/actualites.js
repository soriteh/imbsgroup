import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const PAGE_SIZE=9;
let offset=0, total=0, loading=false;
const root=document.getElementById('allNews');
const counter=document.getElementById('newsCounter');
const button=document.getElementById('loadMoreNews');
const status=document.getElementById('newsStatus');
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderArticle(article,index){
 const summary=article.excerpt||String(article.body||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,240);
 const date=article.published_at?new Date(article.published_at).toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}):'';
 const image=clean(article.cover_image_url||'https://placehold.co/900x560?text=IMBS+GROUP');
 const href='article.html?slug='+encodeURIComponent(article.slug||'');\n return '<article class="article-card bg-white border border-slate-200 rounded-sm overflow-hidden shadow-sm"><a href="'+href+'" aria-label="Lire : '+clean(article.title)+'"><div class="article-media"><img src="'+image+'" alt="'+clean(article.title)+'" loading="lazy" class="w-full h-56 object-cover"></div><div class="p-6">'+(date?'<p class="text-xs font-bold uppercase tracking-wider text-imbs-blue">'+clean(date)+'</p>':'')+'<h3 class="article-title text-xl font-extrabold text-imbs-navy mt-2">'+clean(article.title)+'</h3><p class="text-sm text-slate-600 leading-relaxed mt-3">'+clean(summary)+'</p><span class="inline-flex mt-4 text-sm font-bold text-imbs-blue">Lire l’article →</span></div></a></article>';
}
async function loadNews(){
 if(loading)return;loading=true;button.disabled=true;button.classList.remove('hidden');button.classList.add('inline-flex');button.textContent='Chargement…';status.textContent='';
 const {data,error,count}=await supabase.from('articles').select('title,slug,excerpt,body,cover_image_url,published_at',{count:'exact'}).eq('status','published').order('published_at',{ascending:false}).range(offset,offset+PAGE_SIZE-1);
 if(error){status.textContent='Impossible de charger les actualités. Veuillez réessayer.';if(offset===0)root.innerHTML='<p class="text-slate-500">Les actualités ne sont pas disponibles pour le moment.</p>';button.textContent='Réessayer';button.disabled=false;loading=false;return}
 total=count??total;
 if(!data?.length&&offset===0){root.innerHTML='<p class="text-slate-500">Aucune actualité publiée pour le moment.</p>';counter.textContent='0 publication';button.classList.add('hidden');loading=false;return}
 if(offset===0)root.innerHTML='';
 root.insertAdjacentHTML('beforeend',data.map(renderArticle).join(''));
 offset+=data.length;counter.textContent=total+' publication'+(total>1?'s':'');
 const hasMore=offset<total;button.classList.toggle('hidden',!hasMore);button.classList.toggle('inline-flex',hasMore);button.disabled=false;button.innerHTML='Afficher plus <i data-lucide="chevron-down" class="w-4 h-4"></i>';if(!hasMore)status.textContent='Toutes les publications ont été affichées.';
 lucide.createIcons();loading=false;
}
button.addEventListener('click',loadNews);
loadNews();
