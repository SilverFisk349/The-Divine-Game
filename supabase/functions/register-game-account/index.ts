import { createClient } from "npm:@supabase/supabase-js@2.119.2";
const origin="https://silverfisk349.github.io";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const respond=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return respond(405,{error:"Method not allowed"});
 if(req.headers.get("origin")!==origin)return respond(403,{error:"Origin not allowed"});
 try{
  const length=Number(req.headers.get("content-length")||0);
  if(length>4096)return respond(413,{error:"Request too large"});
  const raw=await req.text();if(raw.length>4096)return respond(413,{error:"Request too large"});
  const data=JSON.parse(raw),name=typeof data.username==="string"?data.username.trim().toLowerCase():"",password=data.password;
  if(!/^[a-z0-9_]{3,24}$/.test(name)||typeof password!=="string"||password.length<8||new TextEncoder().encode(password).length>72)return respond(400,{error:"Use 3–24 letters, numbers or underscores and a password of at least 8 characters (max 72 UTF-8 bytes)."});
  const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:check,error:checkError}=await client.rpc("game_registration_check",{p_name:name});
  if(checkError)return respond(503,{error:"Registration temporarily unavailable."});
  if(check==="invalid_name")return respond(400,{error:"Please choose another account name."});
  if(check!=="ok")return respond(429,{error:"Registration temporarily limited. Try again later."});
  const {error}=await client.auth.admin.createUser({email:name+"@players.thedivinegame.invalid",password,email_confirm:true,app_metadata:{game_account:true,account_name:name}});
  if(error)return respond(error.code==="email_exists"||error.code==="user_already_exists"?409:400,{error:"Account could not be created. Choose another name or try signing in."});
  return respond(201,{ok:true});
 }catch{return respond(400,{error:"Registration could not be completed."})}
});