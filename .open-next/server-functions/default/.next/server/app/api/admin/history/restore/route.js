"use strict";(()=>{var e={};e.id=967,e.ids=[967],e.modules={2934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},4580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},5869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{e.exports=require("buffer")},4770:e=>{e.exports=require("crypto")},7702:e=>{e.exports=require("events")},2048:e=>{e.exports=require("fs")},2615:e=>{e.exports=require("http")},8791:e=>{e.exports=require("https")},8216:e=>{e.exports=require("net")},9801:e=>{e.exports=require("os")},5315:e=>{e.exports=require("path")},6162:e=>{e.exports=require("stream")},2452:e=>{e.exports=require("tls")},7360:e=>{e.exports=require("url")},1764:e=>{e.exports=require("util")},1568:e=>{e.exports=require("zlib")},3418:(e,r,t)=>{t.r(r),t.d(r,{originalPathname:()=>b,patchFetch:()=>v,requestAsyncStorage:()=>x,routeModule:()=>g,serverHooks:()=>E,staticGenerationAsyncStorage:()=>w});var s={};t.r(s),t.d(s,{GET:()=>_,POST:()=>y,dynamic:()=>l,runtime:()=>c});var a=t(9303),i=t(8716),n=t(670),o=t(6923),d=t(7070),u=t(9786);let c="nodejs",l="force-dynamic";class m extends Error{constructor(e,r=400){super(e),this.status=r}}function p(e,r){return d.NextResponse.json({error:e},{status:r})}async function h(){let e=await (0,u.f)();return e?"super_admin"!==e.role?{error:p("최고 관리자만 복구할 수 있습니다.",403)}:{admin:e}:{error:p("관리자 로그인이 필요합니다.",401)}}function f(e){return"string"==typeof e&&/^[1-9]\d{0,17}$/.test(e)}async function _(e){try{let r=await h();if(r.error)return r.error;let{searchParams:t}=new URL(e.url),s=t.get("historyId");if(!f(s))return p("올바르지 않은 수정 기록 ID입니다.",400);let{rows:a}=await (0,o.i6)`
      SELECT
        h.id::text AS id,
        h.action,
        h.schedule_date::text AS schedule_date,
        h.before_data AS target,
        to_jsonb(s) AS current_data

      FROM schedule_history h

      LEFT JOIN schedules s
        ON s.date = h.schedule_date

      WHERE h.id = ${s}::bigint

      LIMIT 1;
    `;if(0===a.length)return p("수정 기록을 찾을 수 없습니다.",404);let i=a[0];return d.NextResponse.json({success:!0,history:{id:i.id,action:i.action,scheduleDate:i.schedule_date},current:i.current_data,target:i.target,expectedExists:null!==i.current_data,expectedVersion:i.current_data?.version??null},{headers:{"Cache-Control":"no-store"}})}catch(e){return console.error("복구 미리보기 오류:",e),p("복구 정보를 불러오지 못했습니다.",500)}}async function y(e){let r,t;try{let e=await h();if(e.error)return e.error;r=e.admin}catch(e){return console.error("복구 인증 오류:",e),p("인증 확인에 실패했습니다.",500)}let s=e.headers.get("origin");if(!s||s!==new URL(e.url).origin)return p("허용되지 않은 요청입니다.",403);let{historyId:a,expectedExists:i,expectedVersion:n}=await e.json().catch(()=>null)??{};if(!f(a))return p("올바르지 않은 수정 기록 ID입니다.",400);if("boolean"!=typeof i)return p("복구 확인 정보가 올바르지 않습니다.",400);if(i&&(!Number.isSafeInteger(n)||n<0)||!i&&null!==n)return p("일정 버전 정보가 올바르지 않습니다.",400);try{let e;t=await o.i6.connect(),await t.sql`BEGIN`;let s=await t.sql`
      SELECT
        id::text AS id,
        action,
        schedule_date::text AS schedule_date,
        before_data

      FROM schedule_history

      WHERE id = ${a}::bigint

      LIMIT 1;
    `;if(0===s.rows.length)throw new m("수정 기록을 찾을 수 없습니다.",404);let u=s.rows[0],c=u.schedule_date;if(!["create","update","delete"].includes(u.action))throw new m("지원하지 않는 수정 기록입니다.",422);let l=await t.sql`
      SELECT version
      FROM schedules
      WHERE date = ${c}::date
      FOR UPDATE;
    `,p=l.rows.length>0,h=p?l.rows[0].version:null;if(p!==i||h!==n)throw new m("다른 관리자가 일정을 변경했습니다. 복구 화면을 다시 열어 주세요.",409);let f=u.before_data;if("create"!==u.action&&null===f)throw new m("복구할 이전 데이터가 없습니다.",422);let _=f?function(e,r){if(!e||"object"!=typeof e||Array.isArray(e))throw new m("복구할 데이터가 올바르지 않습니다.",422);if(e.date!==r)throw new m("복구 기록의 날짜가 일치하지 않습니다.",422);if(null!=e.events&&!Array.isArray(e.events))throw new m("일정 데이터 형식이 올바르지 않습니다.",422);if(null!=e.broadcast_times&&!Array.isArray(e.broadcast_times))throw new m("방송 시간 데이터 형식이 올바르지 않습니다.",422);let t=Array.isArray(e.broadcast_times)?e.broadcast_times:[e.morning_time,e.afternoon_time].filter(e=>"string"==typeof e&&e.trim());return{events:JSON.stringify(e.events??[]),memo:e.memo??"",isBreakDay:!0===e.is_break_day,breakDayImageId:e.break_day_image_id??null,morningTime:e.morning_time??"",afternoonTime:e.afternoon_time??"",broadcastTimes:JSON.stringify(t),version:Number.isInteger(e.version)&&e.version>=0?e.version:0}}(f,c):null;if(!_&&!p)throw new m("이미 일정이 없는 상태입니다.",409);if(await t.sql`
      SELECT set_config(
        'app.admin_id',
        ${String(r.id)},
        true
      );
    `,_){if(p)await t.sql`
        UPDATE schedules
        SET
          events = ${_.events}::jsonb,

          memo = ${_.memo},

          is_break_day = ${_.isBreakDay},

          break_day_image_id =
            ${_.breakDayImageId},

          morning_time = ${_.morningTime},

          afternoon_time = ${_.afternoonTime},

          broadcast_times =
            ${_.broadcastTimes}::jsonb,

          version = schedules.version + 1

        WHERE date = ${c}::date;
      `,e="update";else{let r=_.version+1;await t.sql`
        INSERT INTO schedules (
          date,
          events,
          memo,
          is_break_day,
          version,
          break_day_image_id,
          morning_time,
          afternoon_time,
          broadcast_times,
        )

        VALUES (
          ${c},
          ${_.events}::jsonb,
          ${_.memo},
          ${_.isBreakDay},
          ${r},
          ${_.breakDayImageId},
          ${_.morningTime},
          ${_.afternoonTime},
          ${_.broadcastTimes}::jsonb,
        );
      `,e="create"}}else await t.sql`
        DELETE FROM schedules
        WHERE date = ${c}::date;
      `,e="delete";return await t.sql`COMMIT`,d.NextResponse.json({success:!0,message:`${c} 일정이 복구되었습니다.`,date:c,action:e})}catch(e){if(t)try{await t.sql`ROLLBACK`}catch(e){console.error("복구 롤백 실패:",e)}if(e instanceof m)return p(e.message,e.status);if(e?.code==="23505"||e?.code==="40001"||e?.code==="40P01")return p("다른 작업과 충돌했습니다. 새로고침 후 다시 시도해 주세요.",409);return console.error("일정 복구 오류:",e),p("일정 복구 중 오류가 발생했습니다.",500)}finally{t&&t.release()}}let g=new a.AppRouteRouteModule({definition:{kind:i.x.APP_ROUTE,page:"/api/admin/history/restore/route",pathname:"/api/admin/history/restore",filename:"route",bundlePath:"app/api/admin/history/restore/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/admin/history/restore/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:x,staticGenerationAsyncStorage:w,serverHooks:E}=g,b="/api/admin/history/restore/route";function v(){return(0,n.patchFetch)({serverHooks:E,staticGenerationAsyncStorage:w})}},9786:(e,r,t)=>{t.d(r,{f:()=>n});var s=t(6923),a=t(1615),i=t(8408);async function n(){let e=a.cookies().get("admin_session")?.value;if(!e||!/^[0-9a-f]{64}$/i.test(e))return null;let r=await (0,i.TW)(e),{rows:t}=await (0,s.i6)`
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
  `,n=t[0];return n?{id:n.id,username:n.username,nickname:n.nickname||n.username,role:n.role}:null}}};var r=require("../../../../../webpack-runtime.js");r.C(e);var t=e=>r(r.s=e),s=r.X(0,[948,972,923,573],()=>t(3418));module.exports=s})();