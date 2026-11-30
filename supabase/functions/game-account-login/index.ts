const origins=new Set(["https://silverfisk349.github.io","https://divinegame.se","https://www.divinegame.se"]);
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"";
 const allowed=origins.has(origin);
 const cors={"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store",...(allowed?{"Access-Control-Allow-Origin":origin}:{})};
 const respond=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
 if(!allowed)return respond(403,{error:"Request not allowed"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return respond(403,{error:"Request not allowed"});
 try{
 const raw=await req.text();if(raw.length>4096)return respond(413,{error:"Request too large"});
 const data=JSON.parse(raw),name=typeof data.username==="string"?data.username.trim().toLowerCase():"",password=data.password;
 if(!/^[a-z0-9_]{3,24}$/.test(name)||typeof password!=="string"||new TextEncoder().encode(password).length>72)return respond(400,{error:"Incorrect account name or password, or email not confirmed."});
 const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
 const lookup=await fetch(base+"/rest/v1/rpc/game_login_lookup",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_name:name})});
 if(!lookup.ok)return respond(503,{error:"Sign in temporarily unavailable."});
 const email=await lookup.json();
 if(typeof email!=="string")return respond(401,{error:"Incorrect account name or password, or email not confirmed."});
 const auth=await fetch(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
 if(!auth.ok)return respond(auth.status===429?429:401,{error:"Incorrect account name or password, or email not confirmed."});
 const result=await auth.json();
 if(!result.user?.email_confirmed_at||result.user?.app_metadata?.game_account!==true||!result.access_token||!result.refresh_token)return respond(401,{error:"Sign in not available."});
 return respond(200,{access_token:result.access_token,refresh_token:result.refresh_token});
 }catch{return respond(503,{error:"Sign in temporarily unavailable."})}
});