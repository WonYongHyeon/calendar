"use strict";(()=>{var e={};e.id=502,e.ids=[502],e.modules={2934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},4580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},5869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{e.exports=require("buffer")},4770:e=>{e.exports=require("crypto")},7702:e=>{e.exports=require("events")},2048:e=>{e.exports=require("fs")},2615:e=>{e.exports=require("http")},8791:e=>{e.exports=require("https")},8216:e=>{e.exports=require("net")},9801:e=>{e.exports=require("os")},5315:e=>{e.exports=require("path")},6162:e=>{e.exports=require("stream")},2452:e=>{e.exports=require("tls")},7360:e=>{e.exports=require("url")},1764:e=>{e.exports=require("util")},1568:e=>{e.exports=require("zlib")},3207:(e,r,t)=>{t.r(r),t.d(r,{originalPathname:()=>q,patchFetch:()=>f,requestAsyncStorage:()=>g,routeModule:()=>h,serverHooks:()=>_,staticGenerationAsyncStorage:()=>y});var s={};t.r(s),t.d(s,{GET:()=>m,POST:()=>x,dynamic:()=>c,runtime:()=>l});var o=t(9303),n=t(8716),a=t(670),i=t(6923),u=t(7070),p=t(9786);let l="nodejs",c="force-dynamic";async function m(){try{let{rows:e}=await (0,i.i6)`
      SELECT image_url, post_url, registered_at
      FROM home_gallery_items
      ORDER BY registered_at DESC;
    `;return u.NextResponse.json({items:e},{headers:{"Cache-Control":"no-store"}})}catch(e){return console.error("홈 갤러리 목록 조회 오류:",e),u.NextResponse.json({error:"홈 이미지 목록을 불러오지 못했습니다."},{status:500,headers:{"Cache-Control":"no-store"}})}}function d(e){try{let r=new URL(e);return"http:"===r.protocol||"https:"===r.protocol}catch{return!1}}async function x(e){try{let r=await (0,p.f)();if(!r)return u.NextResponse.json({error:"로그인이 필요합니다."},{status:401});if(!["admin","super_admin"].includes(r.role))return u.NextResponse.json({error:"관리자만 이미지를 등록할 수 있습니다."},{status:403});let t=await e.json(),s="string"==typeof t.imageUrl?t.imageUrl.trim():"",o="string"==typeof t.postUrl?t.postUrl.trim():"";if(s.length>2048||!d(s)||o.length>2048||!d(o))return u.NextResponse.json({error:"올바른 이미지\xb7게시글 URL을 입력해 주세요."},{status:400});let{rows:n}=await (0,i.i6)`
      INSERT INTO home_gallery_items (image_url, post_url)
      VALUES (${s}, ${o})
      RETURNING image_url, post_url, registered_at;
    `;return u.NextResponse.json({item:n[0]},{status:201})}catch(e){return console.error("홈 갤러리 등록 오류:",e),u.NextResponse.json({error:"이미지를 등록하지 못했습니다."},{status:500})}}let h=new o.AppRouteRouteModule({definition:{kind:n.x.APP_ROUTE,page:"/api/home-gallery/route",pathname:"/api/home-gallery",filename:"route",bundlePath:"app/api/home-gallery/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/home-gallery/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:g,staticGenerationAsyncStorage:y,serverHooks:_}=h,q="/api/home-gallery/route";function f(){return(0,a.patchFetch)({serverHooks:_,staticGenerationAsyncStorage:y})}},9786:(e,r,t)=>{t.d(r,{f:()=>a});var s=t(6923),o=t(1615),n=t(8408);async function a(){let e=o.cookies().get("admin_session")?.value;if(!e||!/^[0-9a-f]{64}$/i.test(e))return null;let r=await (0,n.TW)(e),{rows:t}=await (0,s.i6)`
    SELECT
      a.id::text AS id,
      a.username,
      a.nickname,
      a.role
    FROM admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${r}
      AND s.expires_at > NOW()
      AND s.revoked_at IS NULL
      AND a.is_active = TRUE
    LIMIT 1;
  `,a=t[0];return a?{id:a.id,username:a.username,nickname:a.nickname||a.username,role:a.role}:null}}};var r=require("../../../webpack-runtime.js");r.C(e);var t=e=>r(r.s=e),s=r.X(0,[948,972,923,573],()=>t(3207));module.exports=s})();