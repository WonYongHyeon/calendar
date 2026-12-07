"use strict";(()=>{var e={};e.id=461,e.ids=[461],e.modules={2934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},4580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},5869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{e.exports=require("buffer")},4770:e=>{e.exports=require("crypto")},7702:e=>{e.exports=require("events")},2048:e=>{e.exports=require("fs")},2615:e=>{e.exports=require("http")},8791:e=>{e.exports=require("https")},8216:e=>{e.exports=require("net")},9801:e=>{e.exports=require("os")},5315:e=>{e.exports=require("path")},6162:e=>{e.exports=require("stream")},2452:e=>{e.exports=require("tls")},7360:e=>{e.exports=require("url")},1764:e=>{e.exports=require("util")},1568:e=>{e.exports=require("zlib")},5330:(e,t,r)=>{r.r(t),r.d(t,{originalPathname:()=>R,patchFetch:()=>g,requestAsyncStorage:()=>h,routeModule:()=>m,serverHooks:()=>N,staticGenerationAsyncStorage:()=>x});var s={};r.r(s),r.d(s,{GET:()=>l,dynamic:()=>c,runtime:()=>p});var a=r(9303),i=r(8716),n=r(670),o=r(6923),u=r(7070),d=r(9786);let p="nodejs",c="force-dynamic";async function l(e){try{let t=await (0,d.f)();if(!t)return u.NextResponse.json({error:"로그인이 필요합니다."},{status:401});if("super_admin"!==t.role)return u.NextResponse.json({error:"최고 관리자만 조회할 수 있습니다."},{status:403});let{searchParams:r}=new URL(e.url),s=r.get("date")||null,a=r.get("adminId")||null,i=r.get("action")||null,n=r.get("page")||"1";if(!/^[1-9]\d*$/.test(n))return u.NextResponse.json({error:"올바르지 않은 페이지입니다."},{status:400});let p=Number(n);if(!Number.isSafeInteger(p)||p>1e5)return u.NextResponse.json({error:"올바르지 않은 페이지입니다."},{status:400});if(s){let e=/^\d{4}-\d{2}-\d{2}$/.test(s),t=new Date(`${s}T00:00:00Z`),r=!Number.isNaN(t.getTime())&&t.toISOString().slice(0,10)===s;if(!e||!r)return u.NextResponse.json({error:"올바르지 않은 날짜입니다."},{status:400})}if(a&&!/^[1-9]\d{0,17}$/.test(a))return u.NextResponse.json({error:"올바르지 않은 관리자 ID입니다."},{status:400});if(i&&!["create","update","delete"].includes(i))return u.NextResponse.json({error:"올바르지 않은 작업 유형입니다."},{status:400});let c=(p-1)*20,l=await (0,o.i6)`
      SELECT COUNT(*) AS total
      FROM schedule_history h
      WHERE
        (${s}::date IS NULL
          OR h.schedule_date = ${s}::date)

        AND (${a}::bigint IS NULL
          OR h.admin_id = ${a}::bigint)

        AND (${i}::text IS NULL
          OR h.action = ${i});
    `,m=Number(l.rows[0].total),{rows:h}=await (0,o.i6)`
  SELECT
    h.id::text AS id,

    TO_CHAR(
      h.schedule_date,
      'YYYY-MM-DD'
    ) AS schedule_date,

    h.action,
    h.admin_id::text AS admin_id,

    COALESCE(
      NULLIF(TRIM(a.nickname), ''),
      a.username,
      '알 수 없는 관리자'
    ) AS nickname,

    COALESCE(
      a.username,
      '알 수 없는 관리자'
    ) AS username,

    h.before_data,
    h.after_data,
    h.created_at

  FROM schedule_history h

  LEFT JOIN admins a
    ON h.admin_id = a.id

  WHERE
    (${s}::date IS NULL
      OR h.schedule_date = ${s}::date)

    AND (${a}::bigint IS NULL
      OR h.admin_id = ${a}::bigint)

    AND (${i}::text IS NULL
      OR h.action = ${i})

  ORDER BY
    h.created_at DESC,
    h.id DESC

  LIMIT ${20}
  OFFSET ${c};
`;return u.NextResponse.json({success:!0,history:h,pagination:{page:p,pageSize:20,total:m,totalPages:Math.ceil(m/20)}},{headers:{"Cache-Control":"no-store"}})}catch(e){return console.error("일정 수정 기록 조회 오류:",e),u.NextResponse.json({error:"일정 수정 기록을 불러오지 못했습니다."},{status:500})}}let m=new a.AppRouteRouteModule({definition:{kind:i.x.APP_ROUTE,page:"/api/admin/history/route",pathname:"/api/admin/history",filename:"route",bundlePath:"app/api/admin/history/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/admin/history/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:h,staticGenerationAsyncStorage:x,serverHooks:N}=m,R="/api/admin/history/route";function g(){return(0,n.patchFetch)({serverHooks:N,staticGenerationAsyncStorage:x})}},9786:(e,t,r)=>{r.d(t,{f:()=>n});var s=r(6923),a=r(1615),i=r(8408);async function n(){let e=a.cookies().get("admin_session")?.value;if(!e||!/^[0-9a-f]{64}$/i.test(e))return null;let t=await (0,i.TW)(e),{rows:r}=await (0,s.i6)`
    SELECT
      a.id::text AS id,
      a.username,
      a.nickname,
      a.role
    FROM admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${t}
      AND s.expires_at > NOW()
      AND s.revoked_at IS NULL
      AND a.is_active = TRUE
    LIMIT 1;
  `,n=r[0];return n?{id:n.id,username:n.username,nickname:n.nickname||n.username,role:n.role}:null}}};var t=require("../../../../webpack-runtime.js");t.C(e);var r=e=>t(t.s=e),s=t.X(0,[948,972,923,573],()=>r(5330));module.exports=s})();