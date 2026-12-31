// Where syncing goes. This is the same Supabase project as Network and Duovino, with its own table and functions.
// The key is the publishable one and is meant to be public: it can only call lylt_pull and lylt_push (see supabase/lylt.sql),
// and everything is encrypted on the device before it's sent. Leave url blank to turn syncing off.
const CLOUD={url:'https://qjmefypqidheyuzkrlqu.supabase.co',key:'sb_publishable__QoKgDZSuerubzX-TOEh2A_bBLSsmwc'};
