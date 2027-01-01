// Gera os modelos de e-mail do Supabase (supabase/emails/*.html) a partir de api/_emails.js.
// Rode `node scripts/build-emails.mjs` e cole cada arquivo em Authentication > Emails no Supabase.
import {writeFileSync} from 'node:fs';
import {supabaseTemplates,welcomeEmail} from '../api/_emails.js';
for(const [name,t] of Object.entries(supabaseTemplates)){
 writeFileSync(new URL(`../supabase/emails/${name}.html`,import.meta.url),t.html+'\n');
 console.log(`${name}.html  ·  assunto: ${t.subject}`);
}
// Prévia do e-mail de boas-vindas (não vai para o Supabase; é enviado por api/email.js)
writeFileSync(new URL('../supabase/emails/_previa-boas-vindas.html',import.meta.url),welcomeEmail({name:'Elder Souza',marketing:true}).html+'\n');
