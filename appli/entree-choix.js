/* Page d'arrivée : CHOISIE est celle retenue par Manu le 02/01/2027 ; vide, il n'y a pas de page d'arrivée. L'essai (?entree=...) ne marche que sur ce PC et son Wi-Fi. */
(function(){var CHOISIE="tunnel",e=(/[?&]entree=(porte|verrou|tunnel|ceinture)\b/.exec(location.search)||[])[1],l=/^(localhost|127\.0\.0\.1|192\.168\.[\d.]+)$/.test(location.hostname),j="";try{j=localStorage.octogone_entree}catch(x){}
if(e&&l)window.ENTREE=[e,"/essai/m/"];else if(CHOISIE&&(!location.hash||location.hash==="#accueil")&&j!==new Date().toDateString())window.ENTREE=[CHOISIE,"/appli/m/entree_"];
if(window.ENTREE)document.documentElement.classList.add("en")})();
