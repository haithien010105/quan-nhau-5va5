'use strict';
const button=document.querySelector('#setup'),message=document.querySelector('#message');
button.onclick=async()=>{button.disabled=true;message.textContent='Đang thiết lập…';try{const r=await fetch('/api/setup-staging',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});const data=await r.json();if(!r.ok)throw Error(data.error);message.textContent=data.message;}catch(e){message.textContent=e.message;button.disabled=false;}};
