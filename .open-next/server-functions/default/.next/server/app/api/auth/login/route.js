(()=>{var e={};e.id=873,e.ids=[873],e.modules={399:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{"use strict";e.exports=require("buffer")},4770:e=>{"use strict";e.exports=require("crypto")},7702:e=>{"use strict";e.exports=require("events")},2048:e=>{"use strict";e.exports=require("fs")},2615:e=>{"use strict";e.exports=require("http")},8791:e=>{"use strict";e.exports=require("https")},8216:e=>{"use strict";e.exports=require("net")},9801:e=>{"use strict";e.exports=require("os")},5315:e=>{"use strict";e.exports=require("path")},6162:e=>{"use strict";e.exports=require("stream")},2452:e=>{"use strict";e.exports=require("tls")},7360:e=>{"use strict";e.exports=require("url")},1764:e=>{"use strict";e.exports=require("util")},1568:e=>{"use strict";e.exports=require("zlib")},3739:()=>{},6560:(e,t,r)=>{"use strict";r.r(t),r.d(t,{originalPathname:()=>f,patchFetch:()=>x,requestAsyncStorage:()=>m,routeModule:()=>h,serverHooks:()=>y,staticGenerationAsyncStorage:()=>g});var s={};r.r(s),r.d(s,{POST:()=>d,dynamic:()=>l,runtime:()=>c});var i=r(9303),n=r(8716),a=r(670),o=r(6923),u=r(7070),p=r(8408);let c="nodejs",l="force-dynamic";async function d(e){try{let{username:t,password:r}=await e.json()??{};if("string"!=typeof t||"string"!=typeof r||0===t.length||t.length>50||0===r.length||r.length>1024)return u.NextResponse.json({error:"아이디와 비밀번호를 확인해 주세요."},{status:400});let{rows:s}=await (0,o.i6)`
      SELECT
        id,
        username,
        nickname,
        password_hash,
        role,
        is_active
      FROM admins
      WHERE LOWER(username) = LOWER(${t})
      LIMIT 1;
    `,i=s[0],n=!!i?.is_active&&await (0,p.Gv)(r,i.password_hash);if(!i||!n)return u.NextResponse.json({error:"아이디 또는 비밀번호가 올바르지 않습니다."},{status:401});let a=(0,p.LC)(),c=await (0,p.TW)(a),l=new Date(Date.now()+6048e5).toISOString();await (0,o.i6)`
      INSERT INTO admin_sessions (
        admin_id,
        token_hash,
        expires_at
      )
      VALUES (
        ${i.id},
        ${c},
        ${l}::timestamptz
      );
    `,await (0,o.i6)`
      UPDATE admins
      SET last_login_at = NOW()
      WHERE id = ${i.id};
    `;let d=u.NextResponse.json({success:!0,message:"로그인에 성공했습니다.",admin:{id:i.id,username:i.username,role:i.role}});return d.cookies.set("admin_session",a,{httpOnly:!0,secure:!0,sameSite:"lax",path:"/",maxAge:604800}),d.headers.set("Cache-Control","no-store"),d}catch(e){return console.error("Login error:",e),u.NextResponse.json({error:"로그인 처리 중 오류가 발생했습니다."},{status:500})}}let h=new i.AppRouteRouteModule({definition:{kind:n.x.APP_ROUTE,page:"/api/auth/login/route",pathname:"/api/auth/login",filename:"route",bundlePath:"app/api/auth/login/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/auth/login/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:m,staticGenerationAsyncStorage:g,serverHooks:y}=h,f="/api/auth/login/route";function x(){return(0,a.patchFetch)({serverHooks:y,staticGenerationAsyncStorage:g})}},8408:(e,t,r)=>{"use strict";r.d(t,{Gv:()=>o,LC:()=>u,TW:()=>p,c_:()=>c});let s=new TextEncoder,i="pbkdf2_sha256";function n(e){if("string"!=typeof e||e.length%2!=0||!/^[0-9a-f]+$/i.test(e))throw Error("Invalid hex");return Uint8Array.from(e.match(/.{2}/g),e=>parseInt(e,16))}function a(e){return Array.from(e).map(e=>e.toString(16).padStart(2,"0")).join("")}async function o(e,t){try{if("string"!=typeof e||"string"!=typeof t)return!1;let r=t.split("$");if(4!==r.length)return!1;let[a,o,u,p]=r;if(a!==i||o!==String(1e4))return!1;let c=n(u),l=n(p);if(16!==c.length||32!==l.length)return!1;let d=await crypto.subtle.importKey("raw",s.encode(e),"PBKDF2",!1,["deriveBits"]),h=await crypto.subtle.deriveBits({name:"PBKDF2",salt:c,iterations:1e4,hash:"SHA-256"},d,256),m=new Uint8Array(h),g=0;for(let e=0;e<32;e++)g|=l[e]^m[e];return 0===g}catch(e){return console.error("비밀번호 검증 오류:",e.name,e.message),!1}}function u(){return a(crypto.getRandomValues(new Uint8Array(32)))}async function p(e){return a(new Uint8Array(await crypto.subtle.digest("SHA-256",s.encode(e))))}async function c(e){let t=crypto.getRandomValues(new Uint8Array(16)),r=await crypto.subtle.importKey("raw",s.encode(e),"PBKDF2",!1,["deriveBits"]),n=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt:t,iterations:1e4,hash:"SHA-256"},r,256));return[i,1e4,a(t),a(n)].join("$")}}};var t=require("../../../../webpack-runtime.js");t.C(e);var r=e=>t(t.s=e),s=t.X(0,[948,972,923],()=>r(6560));module.exports=s})();