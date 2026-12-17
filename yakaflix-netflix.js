
/* YAKAFLIX home discovery and in-app notification layer.
   This layer uses the existing catalogue and playback functions; it does not
   create a second provider or player implementation. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const readList=(key)=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[];}catch{return [];}};
  let readNotifications=readList("yaka-notifications-read");
  let heroTimer=null;
  let heroIndex=0;

  function makeShelf(id,title){
    let section=$(id);
    if(section)return section;
    section=document.createElement("section");
    section.className="row-section yaka-home-shelf";
    section.id=id;
    const heading=document.createElement("div");
    heading.className="row-title";
    const h=document.createElement("h2");
    h.textContent=title;
    heading.appendChild(h);
    const row=document.createElement("div");
    row.className="poster-row";
    row.id=id+"Row";
    section.append(heading,row);
    return section;
  }
  const shelfSpecs=[
    ["homePopularMovies","Popular Movies"],
    ["homePopularSeries","Popular Series"],
    ["homeAfrica","Ugandan & African Stories"],
    ["homeRecommended","Recommended for You"],
    ["homeGenres","Browse by Genre"]
  ];
  function arrangeHome(){
    const root=document.querySelector(".home-content");
    if(!root)return;
    const continueSection=$("continueSection");
    const trending=$("trending");
    const newSection=$("newSection");
    const vj=$("homeVjSection");
    const years=$("homeYearsSection");
    const coming=$("comingSection");
    const nodes=[
      continueSection,trending,
      newSection,trending,
      makeShelf("homePopularMovies","Popular Movies"),
      makeShelf("homePopularSeries","Popular Series"),
      vj,years,
      makeShelf("homeAfrica","Ugandan & African Stories"),
      makeShelf("homeRecommended","Recommended for You"),
      makeShelf("homeGenres","Browse by Genre")
    ].filter(Boolean);
    nodes.forEach(node=>root.appendChild(node));
    if(coming)coming.hidden=true;
  }
  function setShelf(id,items){
    const section=$(id),row=$(id+"Row");
    if(!section||!row)return;
    const list=(items||[]).filter(Boolean);
    section.hidden=!list.length;
    row.innerHTML=list.map((item,index)=>cardMarkup(item,index)).join("");
    if(typeof bindCards==="function")bindCards(row);
  }
  function genreValue(item){
    return String(item.genre||item.category||"").split(/[|,]/)[0].trim();
  }

  function showYearShelf(year){
    const root=document.querySelector(".home-content"),years=$("homeYearsSection");
    if(!root||!years||typeof catalogue==="undefined")return;
    const section=makeShelf("homeYearResults","Titles from "+year);
    if(!section.parentNode)years.after(section);
    setShelf("homeYearResults",catalogue.filter(item=>String(item.year||"").trim()===String(year)));
    section.scrollIntoView({behavior:"smooth",block:"start"});
  }
  function renderYears(items){
    const section=$("homeYearsSection"),host=$("homeYearChips");
    if(!section||!host)return;
    const years=[...new Set(items.map(item=>String(item.year||"").trim()).filter(year=>/^\d{4}$/.test(year)))].sort((a,b)=>Number(b)-Number(a)).slice(0,16);
    section.hidden=!years.length;host.replaceChildren();
    years.forEach(year=>{
      const button=document.createElement("button");button.type="button";button.className="genre-chip";button.textContent=year;
      button.addEventListener("click",()=>{
        const target=typeof catalogue!=="undefined"?catalogue.filter(item=>String(item.year||"").trim()===year):[];
        showYearShelf(year);
      });
      host.appendChild(button);
    });
  }
  function renderGenres(items){
    const section=$("homeGenres"),row=$("homeGenresRow");
    if(!section||!row)return;
    const genres=[...new Set(items.map(genreValue).filter(Boolean))].slice(0,14);
    section.hidden=!genres.length;
    row.replaceChildren();
    genres.forEach(genre=>{
      const button=document.createElement("button");
      button.type="button";button.className="genre-chip";button.textContent=genre;
      button.addEventListener("click",()=>{
        if(typeof activeGenre!=="undefined")activeGenre=genre;
        if(typeof cataloguePages!=="undefined")Object.keys(cataloguePages).forEach(key=>cataloguePages[key]=1);
        if(typeof renderRows==="function")renderRows();
        location.hash="#movies";
      });
      row.appendChild(button);
    });
  }
  function renderHomeShelves(){
    if(typeof catalogue==="undefined"||!catalogue.length)return;
    arrangeHome();
    const movies=catalogue.filter(item=>item.type==="Movie"&&!item.comingSoon);
    const series=catalogue.filter(item=>item.type==="Series"&&!item.comingSoon);
    const trending=catalogue.filter(item=>Array.isArray(item.group)&&item.group.includes("trending")&&item.type!=="Live TV");
    const africa=catalogue.filter(item=>/uganda|ugandan|east africa|kenya|tanzania|rwanda|burundi|african/i.test([
      item.country,item.region,item.genre,item.category,item.title
    ].filter(Boolean).join(" ")));
    const history=typeof watched!=="undefined"&&watched&&typeof watched==="object"?Object.keys(watched):[];
    const lastWatched=catalogue.find(item=>history.includes(item.title));
    const preferredGenre=lastWatched?genreValue(lastWatched):"";
    let recommended=preferredGenre?catalogue.filter(item=>item!==lastWatched&&item.type!=="Live TV"&&genreValue(item)===preferredGenre):[];
    // Do not label generic trending titles as personalized recommendations.
    // Keep this shelf hidden until viewing history provides a real genre signal.
    setShelf("homePopularMovies",movies.slice(0,24));
    setShelf("homePopularSeries",series.slice(0,24));
    setShelf("homeAfrica",africa.slice(0,24));
    setShelf("homeRecommended",recommended.slice(0,18));
    renderGenres(catalogue.filter(item=>item.type!=="Live TV"));
    renderYears(catalogue.filter(item=>item.type!=="Live TV"));
    if(!heroTimer){
      const heroItems=(trending.length?trending:movies).filter(item=>item.img);
      if(heroItems.length){
        heroIndex=0;
        renderEditorialHero(heroItems[heroIndex]);
        heroTimer=setInterval(()=>{
          if(document.hidden||!heroItems.length)return;
          heroIndex=(heroIndex+1)%heroItems.length;
          renderEditorialHero(heroItems[heroIndex]);
        },35000);
      }
    }
  }

  function renderNotifications(){
    const panel=$("notificationPanel"),list=$("notificationList"),count=$("notificationCount");
    if(!panel||!list||typeof catalogue==="undefined")return;
    const items=catalogue.filter(item=>item.addedAt&&Number.isFinite(Date.parse(item.addedAt)))
      .sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt)).slice(0,12);
    const unread=items.filter(item=>!readNotifications.includes(String(item.id||item.title)));
    if(count){count.textContent=String(unread.length);count.hidden=!unread.length;}
    list.replaceChildren();
    if(!items.length){
      const empty=document.createElement("p");empty.className="notification-empty";
      empty.textContent="New release updates will appear here when the catalogue provides release information.";
      list.appendChild(empty);return;
    }
    items.forEach(item=>{
      const button=document.createElement("button");
      button.type="button";button.className="notification-item"+(readNotifications.includes(String(item.id||item.title))?"":" is-unread");
      const title=document.createElement("strong");title.textContent="New on YAKAFLIX: "+item.title;
      const note=document.createElement("small");note.textContent=[item.year,item.type,item.cast?("VJ "+item.cast):""].filter(Boolean).join(" · ")||"Recently added";
      button.append(title,note);
      button.addEventListener("click",()=>{
        const key=String(item.id||item.title);
        if(!readNotifications.includes(key))readNotifications.push(key);
        try{localStorage.setItem("yaka-notifications-read",JSON.stringify(readNotifications));}catch{}
        panel.hidden=true;renderNotifications();
        if(typeof openDetails==="function")openDetails(item);
      });
      list.appendChild(button);
    });
  }

  function wireNotifications(){
    const toggle=$("notificationToggle"),panel=$("notificationPanel"),mark=$("markNotificationsRead");
    if(!toggle||!panel)return;
    toggle.addEventListener("click",event=>{
      event.stopPropagation();panel.hidden=!panel.hidden;
      if(!panel.hidden)renderNotifications();
    });
    panel.addEventListener("click",event=>event.stopPropagation());
    document.addEventListener("click",event=>{
      if(!panel.hidden&&!panel.contains(event.target)&&event.target!==toggle)panel.hidden=true;
    });
    if(mark)mark.addEventListener("click",()=>{
      if(typeof catalogue!=="undefined"){
        catalogue.filter(item=>item.addedAt).forEach(item=>{
          const key=String(item.id||item.title);
          if(!readNotifications.includes(key))readNotifications.push(key);
        });
      }
      try{localStorage.setItem("yaka-notifications-read",JSON.stringify(readNotifications));}catch{}
      renderNotifications();
    });
    renderNotifications();
  }

  function installRenderHook(){
    if(typeof window.renderRows!=="function"||window.renderRows.__yakaHomeHook)return;
    const original=window.renderRows;
    const wrapped=function(){
      const result=original.apply(this,arguments);
      renderHomeShelves();
      renderNotifications();
      return result;
    };
    wrapped.__yakaHomeHook=true;
    window.renderRows=wrapped;
    renderHomeShelves();
  }

  arrangeHome();
  wireNotifications();
  installRenderHook();
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){renderHomeShelves();renderNotifications();}
  });
  window.addEventListener("load",()=>{renderHomeShelves();renderNotifications();});
})();
