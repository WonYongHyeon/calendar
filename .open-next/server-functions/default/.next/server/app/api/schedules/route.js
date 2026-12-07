"use strict";(()=>{var e={};e.id=109,e.ids=[109],e.modules={2934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},4580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},5869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{e.exports=require("buffer")},4770:e=>{e.exports=require("crypto")},7702:e=>{e.exports=require("events")},2048:e=>{e.exports=require("fs")},2615:e=>{e.exports=require("http")},8791:e=>{e.exports=require("https")},8216:e=>{e.exports=require("net")},9801:e=>{e.exports=require("os")},5315:e=>{e.exports=require("path")},6162:e=>{e.exports=require("stream")},2452:e=>{e.exports=require("tls")},7360:e=>{e.exports=require("url")},1764:e=>{e.exports=require("util")},1568:e=>{e.exports=require("zlib")},3388:(e,r,t)=>{t.r(r),t.d(r,{originalPathname:()=>g,patchFetch:()=>h,requestAsyncStorage:()=>m,routeModule:()=>p,serverHooks:()=>x,staticGenerationAsyncStorage:()=>_});var s={};t.r(s),t.d(s,{GET:()=>l,POST:()=>c});var a=t(9303),n=t(8716),o=t(670),i=t(6923),u=t(7070),d=t(9786);async function l(e){try{let{searchParams:r}=new URL(e.url),t=r.get("year"),s=r.get("month");if(!t||!s||!/^\d{4}$/.test(t)||!/^\d{1,2}$/.test(s))return u.NextResponse.json({error:"올바른 년도와 월을 입력해 주세요."},{status:400});let a=Number(t),n=Number(s);if(a<1||n<1||n>12)return u.NextResponse.json({error:"올바르지 않은 날짜입니다."},{status:400});let o=String(n).padStart(2,"0"),d=`${t}-${o}-01`,{rows:l}=await (0,i.i6)`
      SELECT
        TO_CHAR(date, 'YYYY-MM-DD') AS date_key,
        events,
        memo,
        is_break_day,
        version,
        break_day_image_id,
        broadcast_times
      FROM schedules
      WHERE date >= ${d}::date
        AND date < (${d}::date + INTERVAL '1 month')
      ORDER BY date ASC;
    `,c={};for(let e of l)c[e.date_key]={events:e.events||[],memo:e.memo||"",isBreakDay:e.is_break_day||!1,version:e.version,breakDayImageId:e.break_day_image_id,broadcastTimes:Array.isArray(e.broadcast_times)?e.broadcast_times:[]};return u.NextResponse.json(c,{status:200})}catch(e){return console.error("SCHEDULE_DB_DEBUG:",JSON.stringify({postgresUrlExists:!!process.env.POSTGRES_URL,errorName:e?.name??null,errorCode:e?.code??null,errorMessage:e?.message??null,causeCode:e?.cause?.code??null})),u.NextResponse.json({error:"Failed to fetch schedules"},{status:500})}}async function c(e){let r;try{r=await (0,d.f)()}catch(e){return console.error("관리자 인증 오류:",e),u.NextResponse.json({error:"인증 확인 중 오류가 발생했습니다."},{status:500})}if(!r)return u.NextResponse.json({error:"관리자 로그인이 필요합니다."},{status:401});if(!["admin","super_admin"].includes(r.role))return u.NextResponse.json({error:"일정 수정 권한이 없습니다."},{status:403});let t=e.headers.get("origin");if(!t||t!==new URL(e.url).origin)return u.NextResponse.json({error:"허용되지 않은 요청입니다."},{status:403});try{let{date:t,events:s,memo:a,isBreakDay:n,version:o,breakDayImageId:d,morningTime:l,afternoonTime:c,broadcastTimes:p}=await e.json();if("string"!=typeof t||!/^\d{4}-\d{2}-\d{2}$/.test(t))return u.NextResponse.json({error:"올바르지 않은 날짜입니다."},{status:400});let m=Array.isArray(p)?[...new Set(p.filter(e=>"string"==typeof e).map(e=>e.trim()).filter(Boolean))].sort():null,_=m?JSON.stringify(m):null,x=_??JSON.stringify([l,c].filter(e=>"string"==typeof e&&e.trim()).map(e=>e.trim()).sort()),{rows:g}=await (0,i.i6)`
      SELECT version
      FROM schedules
      WHERE date = ${t};
    `,h=g.length>0?g[0].version:null;if(g.length>0&&h!==o)return u.NextResponse.json({error:"다른 사용자에 의해 이미 수정되었습니다.\n캘린더를 새로고침하여 최신 일정을 반영합니다."},{status:409});if(g.length>0){let{rows:e}=await (0,i.i6)`

        WITH actor AS MATERIALIZED (
          SELECT set_config(
            'app.admin_id',
            ${String(r.id)},
            true
          ) AS admin_id
        )

        UPDATE schedules
        SET
          events = ${JSON.stringify(s)},
          memo = ${a},
          is_break_day = ${n},

          version = schedules.version + 1,

          break_day_image_id = ${n?d:null},

          morning_time = ${l},
          afternoon_time = ${c},

          broadcast_times = COALESCE(
            ${_}::jsonb,
            broadcast_times
          )

        FROM actor

        WHERE schedules.date = ${t}
          AND schedules.version = ${o}

        RETURNING schedules.*;
      `;if(0===e.length)return u.NextResponse.json({error:"다른 사용자에 의해 이미 수정되었습니다.\n캘린더를 새로고침해 주세요."},{status:409});return u.NextResponse.json({message:"Schedule updated successfully",schedule:e[0]},{status:200})}{let{rows:e}=await (0,i.i6)`

        WITH actor AS MATERIALIZED (
          SELECT set_config(
            'app.admin_id',
            ${String(r.id)},
            true
          ) AS admin_id
        )

        INSERT INTO schedules (
          date,
          events,
          memo,
          is_break_day,
          version,
          break_day_image_id,
          morning_time,
          afternoon_time,
          broadcast_times
        )

        SELECT
          ${t},
          ${JSON.stringify(s)},
          ${a},
          ${n},
          1,
          ${n?d:null},
          ${l},
          ${c},
          ${x}::jsonb

        FROM actor

        RETURNING *;
      `;return u.NextResponse.json({message:"Schedule created successfully",schedule:e[0]},{status:200})}}catch(e){if(console.error("Failed to save schedule:",e),e?.code==="23505")return u.NextResponse.json({error:"다른 사용자에 의해 일정이 이미 생성되었습니다.\n캘린더를 새로고침해 주세요."},{status:409});return u.NextResponse.json({error:"Failed to save schedule"},{status:500})}}let p=new a.AppRouteRouteModule({definition:{kind:n.x.APP_ROUTE,page:"/api/schedules/route",pathname:"/api/schedules",filename:"route",bundlePath:"app/api/schedules/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/schedules/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:m,staticGenerationAsyncStorage:_,serverHooks:x}=p,g="/api/schedules/route";function h(){return(0,o.patchFetch)({serverHooks:x,staticGenerationAsyncStorage:_})}},9786:(e,r,t)=>{t.d(r,{f:()=>o});var s=t(6923),a=t(1615),n=t(8408);async function o(){let e=a.cookies().get("admin_session")?.value;if(!e||!/^[0-9a-f]{64}$/i.test(e))return null;let r=await (0,n.TW)(e),{rows:t}=await (0,s.i6)`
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
  `,o=t[0];return o?{id:o.id,username:o.username,nickname:o.nickname||o.username,role:o.role}:null}}};var r=require("../../../webpack-runtime.js");r.C(e);var t=e=>r(r.s=e),s=r.X(0,[948,972,923,573],()=>t(3388));module.exports=s})();