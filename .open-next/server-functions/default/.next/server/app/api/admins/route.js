"use strict";(()=>{var e={};e.id=403,e.ids=[403],e.modules={2934:e=>{e.exports=require("next/dist/client/components/action-async-storage.external.js")},4580:e=>{e.exports=require("next/dist/client/components/request-async-storage.external.js")},5869:e=>{e.exports=require("next/dist/client/components/static-generation-async-storage.external.js")},399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},8893:e=>{e.exports=require("buffer")},4770:e=>{e.exports=require("crypto")},7702:e=>{e.exports=require("events")},2048:e=>{e.exports=require("fs")},2615:e=>{e.exports=require("http")},8791:e=>{e.exports=require("https")},8216:e=>{e.exports=require("net")},9801:e=>{e.exports=require("os")},5315:e=>{e.exports=require("path")},6162:e=>{e.exports=require("stream")},2452:e=>{e.exports=require("tls")},7360:e=>{e.exports=require("url")},1764:e=>{e.exports=require("util")},1568:e=>{e.exports=require("zlib")},4964:(e,r,t)=>{t.r(r),t.d(r,{originalPathname:()=>_,patchFetch:()=>T,requestAsyncStorage:()=>f,routeModule:()=>E,serverHooks:()=>h,staticGenerationAsyncStorage:()=>g});var s={};t.r(s),t.d(s,{GET:()=>x,PATCH:()=>N,POST:()=>R,dynamic:()=>l,runtime:()=>c});var n=t(9303),a=t(8716),i=t(670),o=t(6923),u=t(7070),d=t(9786),p=t(8408);let c="nodejs",l="force-dynamic";async function m(){let e=await (0,d.f)();return e?"super_admin"!==e.role?{error:u.NextResponse.json({error:"최고 관리자만 접근할 수 있습니다."},{status:403})}:{admin:e}:{error:u.NextResponse.json({error:"로그인이 필요합니다."},{status:401})}}async function x(){try{let e=await m();if(e.error)return e.error;let{rows:r}=await (0,o.i6)`
      SELECT
        id::text AS id,
        username,
        nickname,
        role,
        is_active,
        created_at,
        last_login_at
      FROM admins
      ORDER BY created_at ASC, id ASC;
    `;return u.NextResponse.json({success:!0,admins:r},{headers:{"Cache-Control":"no-store"}})}catch(e){return console.error("관리자 목록 조회 오류:",e),u.NextResponse.json({error:"관리자 목록을 불러오지 못했습니다."},{status:500})}}async function R(e){try{let r=await m();if(r.error)return r.error;let t=e.headers.get("origin");if(!t||t!==new URL(e.url).origin)return u.NextResponse.json({error:"허용되지 않은 요청입니다."},{status:403});let s=await e.json(),n="string"==typeof s?.username?s.username.trim():"",a="string"==typeof s?.nickname?s.nickname.trim():"",i=s?.password;if(!/^[a-zA-Z0-9_]{3,50}$/.test(n))return u.NextResponse.json({error:"아이디는 영문, 숫자, 밑줄(_)을 사용해 3~50자로 입력해 주세요."},{status:400});if(a.length<1||a.length>30)return u.NextResponse.json({error:"닉네임은 1~30자로 입력해 주세요."},{status:400});if("string"!=typeof i||i.length<8||i.length>128)return u.NextResponse.json({error:"비밀번호는 8~128자로 설정해 주세요."},{status:400});if((await (0,o.i6)`
      SELECT id
      FROM admins
      WHERE LOWER(username) = LOWER(${n})
      LIMIT 1;
    `).rows.length>0)return u.NextResponse.json({error:"이미 사용 중인 아이디입니다."},{status:409});let d=await (0,p.c_)(i),{rows:c}=await (0,o.i6)`
      INSERT INTO admins (
        username,
        nickname,
        password_hash,
        role,
        is_active,
        created_by
      )
      VALUES (
        ${n},
        ${a},
        ${d},
        'admin',
        TRUE,
        ${r.admin.id}
      )
      RETURNING
        id::text AS id,
        username,
        nickname,
        role,
        is_active,
        created_at;
    `;return u.NextResponse.json({success:!0,message:"관리자 계정이 생성되었습니다.",admin:c[0]},{status:201,headers:{"Cache-Control":"no-store"}})}catch(e){if("23505"===e.code)return u.NextResponse.json({error:"이미 사용 중인 아이디입니다."},{status:409});return console.error("관리자 생성 오류:",e),u.NextResponse.json({error:"관리자 생성 중 오류가 발생했습니다."},{status:500})}}async function N(e){try{let r=await m();if(r.error)return r.error;let t=e.headers.get("origin");if(!t||t!==new URL(e.url).origin)return u.NextResponse.json({error:"허용되지 않은 요청입니다."},{status:403});let s=await e.json().catch(()=>null),{action:n,adminId:a}=s??{};if("string"!=typeof a||!/^[1-9][0-9]{0,17}$/.test(a))return u.NextResponse.json({error:"올바르지 않은 관리자 ID입니다."},{status:400});if("set_active"===n){let{isActive:e}=s;if("boolean"!=typeof e)return u.NextResponse.json({error:"계정 상태가 올바르지 않습니다."},{status:400});let{rows:r}=await (0,o.i6)`
        WITH updated AS (
          UPDATE admins
          SET is_active = ${e}
          WHERE id = ${a}::bigint
            AND role = 'admin'
          RETURNING id, username, is_active
        ),
        revoked AS (
          UPDATE admin_sessions
          SET revoked_at = NOW()
          WHERE admin_id IN (
            SELECT id FROM updated
          )
          AND revoked_at IS NULL
          AND ${!e}
          RETURNING id
        )
        SELECT
          id::text AS id,
          username,
          is_active
        FROM updated;
      `;if(0===r.length)return u.NextResponse.json({error:"관리자를 찾을 수 없거나 변경할 수 없는 계정입니다."},{status:404});return u.NextResponse.json({success:!0,message:e?"관리자 계정이 활성화되었습니다.":"관리자 계정이 비활성화되었습니다.",admin:r[0]})}if("reset_password"===n){let{password:e}=s;if("string"!=typeof e||e.length<8||e.length>128)return u.NextResponse.json({error:"비밀번호는 8~128자로 설정해 주세요."},{status:400});let r=await (0,p.c_)(e),{rows:t}=await (0,o.i6)`
        WITH updated AS (
          UPDATE admins
          SET password_hash = ${r}
          WHERE id = ${a}::bigint
            AND role = 'admin'
          RETURNING id, username
        ),
        revoked AS (
          UPDATE admin_sessions
          SET revoked_at = NOW()
          WHERE admin_id IN (
            SELECT id FROM updated
          )
          AND revoked_at IS NULL
          RETURNING id
        )
        SELECT
          id::text AS id,
          username
        FROM updated;
      `;if(0===t.length)return u.NextResponse.json({error:"관리자를 찾을 수 없거나 변경할 수 없는 계정입니다."},{status:404});return u.NextResponse.json({success:!0,message:"비밀번호가 변경되었습니다. 기존 로그인은 모두 해제됩니다."})}return u.NextResponse.json({error:"지원하지 않는 작업입니다."},{status:400})}catch(e){return console.error("관리자 계정 변경 오류:",e),u.NextResponse.json({error:"관리자 계정 변경 중 오류가 발생했습니다."},{status:500})}}let E=new n.AppRouteRouteModule({definition:{kind:a.x.APP_ROUTE,page:"/api/admins/route",pathname:"/api/admins",filename:"route",bundlePath:"app/api/admins/route"},resolvedPagePath:"/Users/yonghyeon/Desktop/workspace/schedule_main/src/app/api/admins/route.js",nextConfigOutput:"standalone",userland:s}),{requestAsyncStorage:f,staticGenerationAsyncStorage:g,serverHooks:h}=E,_="/api/admins/route";function T(){return(0,i.patchFetch)({serverHooks:h,staticGenerationAsyncStorage:g})}},9786:(e,r,t)=>{t.d(r,{f:()=>i});var s=t(6923),n=t(1615),a=t(8408);async function i(){let e=n.cookies().get("admin_session")?.value;if(!e||!/^[0-9a-f]{64}$/i.test(e))return null;let r=await (0,a.TW)(e),{rows:t}=await (0,s.i6)`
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
  `,i=t[0];return i?{id:i.id,username:i.username,nickname:i.nickname||i.username,role:i.role}:null}}};var r=require("../../../webpack-runtime.js");r.C(e);var t=e=>r(r.s=e),s=r.X(0,[948,972,923,573],()=>t(4964));module.exports=s})();