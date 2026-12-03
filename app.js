
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

const db=createClient('https://ywuirttftguucsekikwi.supabase.co','sb_publishable_AIQAqwUcVQ5KQG7w7sAgSg_ANElp8Ss');

const $=id=>document.getElementById(id);
let lists=[],current,items=[],frequent=[],channel,catalog=[],uid,ready=false;

const check=r=>{
    if(r.error)throw r.error;
    return r.data
};

const run=fn=>async(...args)=>{
    try{await fn(...args)}
    catch(e){$('status').textContent=e.message||String(e)}
};

let families=[],familyMap=new Map(),categoryOrder=[];
const fallback={name:"Autres",color:"#626b70"};
const norm=n=>n.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");

const categoryRank=n=>categoryOrder.indexOf(
    (familyMap.get(norm(n))||(families.find(f=>f.name==="Autres")||fallback)).name
);

const compareItems=(a,b)=>categoryRank(a.name)-categoryRank(b.name)
    ||a.name.localeCompare(b.name,"fr",{sensitivity:"base"});

function tile(parent,label,fn,name=label){
    const b=document.createElement('button');
    b.textContent=label;
    const f=familyMap.get(norm(name))||(families.find(f=>f.name==="Autres")||fallback);
    b.style.setProperty("--family",f.color);
    b.title=f.name;
    b.onclick=run(fn);
    parent.append(b)
}

function render(){
    for(const id of ['todo','frequent','catalog'])$(id).replaceChildren();

    const key=n=>n.trim().toLowerCase();
    const active=n=>items.some(x=>!x.bought&&key(x.name)===key(n));

    for(const x of items.filter(x=>!x.bought).sort(compareItems))
        tile($('todo'),x.name+(x.qty?' · '+x.qty:''),async()=>{
            check(await db.from('items').update({bought:true}).eq('id',x.id));
            await refresh()
        },x.name);

    const top=frequent.slice(0,12);

    for(const x of top.filter(x=>!active(x.name)))
        tile($('frequent'),x.name,()=>add(x.name,''),x.name);

    $('frequent-empty').hidden=!!$('frequent').children.length;

    const names=new Map(
        [...catalog,...items.map(x=>x.name),...frequent.map(x=>x.name)]
        .map(n=>[key(n),n])
    );

    for(const n of names.values())
        if(!active(n)&&key(n).includes(key($('search').value)))
            tile($('catalog'),n,async()=>{
                await add(n,'');
                $('search').value='';
                render()
            },n);
}

async function refresh(){
    if(!current)return;
    const id=current;

    const [data,stats]=await Promise.all([
        db.from('items').select('*').eq('list_id',id).order('name'),
        db.from('product_frequency').select('*').eq('list_id',id)
            .order('uses',{ascending:false}).order('name').limit(12)
    ]);

    if(current!==id)return;
    items=check(data);
    frequent=check(stats);
    render();
    $('status').textContent='Synchronisé';
}

function controls(){
    const l=lists.find(l=>l.id===current);
    $('create').disabled=!ready;
    $('share').disabled=!ready||!l;
    $('delete').disabled=!ready||!l||l.owner!==uid;
}

async function select(id){
    $('invite-panel').hidden=true;
    current=id;
    controls();
    localStorage.setItem('current',id);
    $('lists').value=id;

    if(channel)await db.removeChannel(channel);

    channel=db.channel('items-'+id)
        .on('postgres_changes',{
            event:'*',
            schema:'public',
            table:'items',
            filter:'list_id=eq.'+id
        },run(refresh)).subscribe();

    await refresh()
}

async function load(id){
    lists=check(await db.from('lists').select('*'));
    $('lists').replaceChildren();

    for(const l of lists){
        const o=document.createElement('option');
        o.value=l.id;
        o.textContent=l.name;
        $('lists').append(o)
    }

    if(lists.length)
        await select(lists.find(l=>l.id===id)?.id||lists[0].id);
    else{
        current=null;
        localStorage.removeItem('current');

        if(channel){
            await db.removeChannel(channel);
            channel=null
        }

        items=[];
        frequent=[];
        render();
        controls();
        $('status').textContent='Crée une liste pour commencer.'
    }
}

async function add(n,q){
    if(!n)return;
    if(!current)throw Error('Crée une liste');

    const old=items.find(x=>x.name.toLowerCase()===n.toLowerCase());

    if(old)
        check(await db.from('items')
            .update({bought:false,qty:q||old.qty}).eq('id',old.id));
    else
        check(await db.from('items')
            .insert({list_id:current,name:n,qty:q}));

    await refresh()
}

$('delete').onclick=run(async()=>{
    const l=lists.find(l=>l.id===current);
    if(!l||l.owner!==uid)return;

    if(!confirm('Supprimer définitivement « '+l.name+' » et tous ses produits pour tous les membres ?'))return;

    check(await db.rpc('delete_list',{target:l.id}));
    await load();
});

$('create').onclick=run(async()=>{
    const n=prompt('Nom de la liste','Courses maison');

    if(n?.trim())
        await load(check(await db.rpc('create_list',{n:n.trim()})))
});

$('lists').onchange=run(()=>select($('lists').value));

$('share').onclick=run(async()=>{
    const l=lists.find(l=>l.id===current);
    if(!l)return;
    if(!l.token)throw Error('Invitation indisponible');

    const u=new URL(location.pathname,location.origin);
    u.searchParams.set('join',l.token);

    $('invite-url').value=u.href;
    $('invite-panel').hidden=false;
    $('invite-url').focus();
    $('invite-url').select();
});

$('invite-copy').onclick=run(async()=>{
    const input=$('invite-url');

    try{
        await navigator.clipboard.writeText(input.value);
        $('status').textContent='Lien privé copié'
    }catch(e){
        input.focus();
        input.select();
        $('status').textContent='Copie manuellement le lien sélectionné.'
    }
});

$('invite-close').onclick=()=>{
    $('invite-panel').hidden=true
};

$('add').onsubmit=run(async e=>{
    e.preventDefault();
    await add($('name').value.trim(),$('qty').value.trim());
    $('add').reset()
});

$('search').oninput=render;

await run(async()=>{
    const response=await fetch('catalogue.json',{cache:'no-cache'});

    if(!response.ok)throw Error('Catalogue inaccessible');

    families=await response.json();

    if(!Array.isArray(families)||!families.every(f=>
        typeof f.name==='string'
        &&/^#[0-9a-f]{6}$/i.test(f.color)
        &&Array.isArray(f.products)
        &&f.products.every(n=>typeof n==='string')
    ))throw Error('Format du catalogue invalide');

    categoryOrder=families.map(f=>f.name);
    familyMap=new Map(families.flatMap(f=>f.products.map(n=>[norm(n),f])));
    catalog=families.flatMap(f=>f.products);

    let s=check(await db.auth.getSession()).session;

    if(!s)s=check(await db.auth.signInAnonymously()).session;
    if(!s)throw Error('Authentification impossible');

    uid=s.user.id;
    ready=true;
    controls();

    let id=localStorage.getItem('current');

    const url=new URL(location.href);
    const t=url.searchParams.get('join')
        ||new URLSearchParams(url.hash.slice(1)).get('join');

    if(t){
        try{
            id=check(await db.rpc('join_list',{t}));
            await load(id);

            if(current!==id)throw Error('Liste partagée inaccessible');

            url.searchParams.delete('join');

            if(new URLSearchParams(url.hash.slice(1)).has('join'))
                url.hash='';

            history.replaceState(null,'',url.pathname+url.search+url.hash);
            $('status').textContent='Liste partagée rejointe';

        }catch(e){
            await load(localStorage.getItem('current'));
            throw Error('Invitation : '+(e.message||String(e)));
        }
    }else await load(id);

    render();

    setInterval(()=>{
        if(document.visibilityState==='visible')
            run(async()=>{
                const fresh=check(await db.from('lists').select('*'));

                if(JSON.stringify(fresh.map(l=>l.id).sort())
                    !==JSON.stringify(lists.map(l=>l.id).sort()))
                    await load(current);
                else if(current)
                    await refresh()
            })()
    },15000)
})();

if('serviceWorker'in navigator)
    navigator.serviceWorker.register('sw.js').catch(()=>{});

// Orientation portrait sur smartphone
const phone=matchMedia('(pointer: coarse)').matches
    &&Math.min(screen.width,screen.height)<600;

function lockPhone(){
    if(phone
        &&(matchMedia('(display-mode: fullscreen)').matches
        ||matchMedia('(display-mode: standalone)').matches
        ||navigator.standalone)
        &&screen.orientation?.lock)
        screen.orientation.lock('portrait').catch(()=>{});
}

lockPhone();

document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)lockPhone()
});

document.addEventListener('pointerup',lockPhone);
