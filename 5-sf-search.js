/*! MiniSearch v7.2.0 — MIT License — https://github.com/lucaong/minisearch */
/**
 * Minified by jsDelivr using Terser v5.39.0.
 * Original file: /npm/minisearch@7.2.0/dist/umd/index.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
!function(t,e){"object"==typeof exports&&"undefined"!=typeof module?module.exports=e():"function"==typeof define&&define.amd?define(e):(t="undefined"!=typeof globalThis?globalThis:t||self).MiniSearch=e()}(this,(function(){"use strict";const t="KEYS",e="VALUES",s="";class i{constructor(t,e){const s=t._tree,i=Array.from(s.keys());this.set=t,this._type=e,this._path=i.length>0?[{node:s,keys:i}]:[]}next(){const t=this.dive();return this.backtrack(),t}dive(){if(0===this._path.length)return{done:!0,value:void 0};const{node:t,keys:e}=n(this._path);if(n(e)===s)return{done:!1,value:this.result()};const i=t.get(n(e));return this._path.push({node:i,keys:Array.from(i.keys())}),this.dive()}backtrack(){if(0===this._path.length)return;const t=n(this._path).keys;t.pop(),t.length>0||(this._path.pop(),this.backtrack())}key(){return this.set._prefix+this._path.map((({keys:t})=>n(t))).filter((t=>t!==s)).join("")}value(){return n(this._path).node.get(s)}result(){switch(this._type){case e:return this.value();case t:return this.key();default:return[this.key(),this.value()]}}[Symbol.iterator](){return this}}const n=t=>t[t.length-1],o=(t,e,i,n,r,c,h,u)=>{const d=c*h;t:for(const a of t.keys())if(a===s){const e=r[d-1];e<=i&&n.set(u,[t.get(a),e])}else{let s=c;for(let t=0;t<a.length;++t,++s){const n=a[t],o=h*s,c=o-h;let u=r[o];const d=Math.max(0,s-i-1),l=Math.min(h-1,s+i);for(let t=d;t<l;++t){const s=n!==e[t],i=r[c+t]+ +s,h=r[c+t+1]+1,d=r[o+t]+1,a=r[o+t+1]=Math.min(i,h,d);a<u&&(u=a)}if(u>i)continue t}o(t.get(a),e,i,n,r,s,h,u+a)}};class r{constructor(t=new Map,e=""){this._size=void 0,this._tree=t,this._prefix=e}atPrefix(t){if(!t.startsWith(this._prefix))throw new Error("Mismatched prefix");const[e,i]=c(this._tree,t.slice(this._prefix.length));if(void 0===e){const[e,n]=f(i);for(const i of e.keys())if(i!==s&&i.startsWith(n)){const s=new Map;return s.set(i.slice(n.length),e.get(i)),new r(s,t)}}return new r(e,t)}clear(){this._size=void 0,this._tree.clear()}delete(t){return this._size=void 0,d(this._tree,t)}entries(){return new i(this,"ENTRIES")}forEach(t){for(const[e,s]of this)t(e,s,this)}fuzzyGet(t,e){return((t,e,s)=>{const i=new Map;if(void 0===e)return i;const n=e.length+1,r=n+s,c=new Uint8Array(r*n).fill(s+1);for(let t=0;t<n;++t)c[t]=t;for(let t=1;t<r;++t)c[t*n]=t;return o(t,e,s,i,c,1,n,""),i})(this._tree,t,e)}get(t){const e=h(this._tree,t);return void 0!==e?e.get(s):void 0}has(t){const e=h(this._tree,t);return void 0!==e&&e.has(s)}keys(){return new i(this,t)}set(t,e){if("string"!=typeof t)throw new Error("key must be a string");this._size=void 0;return u(this._tree,t).set(s,e),this}get size(){if(this._size)return this._size;this._size=0;const t=this.entries();for(;!t.next().done;)this._size+=1;return this._size}update(t,e){if("string"!=typeof t)throw new Error("key must be a string");this._size=void 0;const i=u(this._tree,t);return i.set(s,e(i.get(s))),this}fetch(t,e){if("string"!=typeof t)throw new Error("key must be a string");this._size=void 0;const i=u(this._tree,t);let n=i.get(s);return void 0===n&&i.set(s,n=e()),n}values(){return new i(this,e)}[Symbol.iterator](){return this.entries()}static from(t){const e=new r;for(const[s,i]of t)e.set(s,i);return e}static fromObject(t){return r.from(Object.entries(t))}}const c=(t,e,i=[])=>{if(0===e.length||null==t)return[t,i];for(const n of t.keys())if(n!==s&&e.startsWith(n))return i.push([t,n]),c(t.get(n),e.slice(n.length),i);return i.push([t,e]),c(void 0,"",i)},h=(t,e)=>{if(0===e.length||null==t)return t;for(const i of t.keys())if(i!==s&&e.startsWith(i))return h(t.get(i),e.slice(i.length))},u=(t,e)=>{const i=e.length;t:for(let n=0;t&&n<i;){for(const o of t.keys())if(o!==s&&e[n]===o[0]){const s=Math.min(i-n,o.length);let r=1;for(;r<s&&e[n+r]===o[r];)++r;const c=t.get(o);if(r===o.length)t=c;else{const s=new Map;s.set(o.slice(r),c),t.set(e.slice(n,n+r),s),t.delete(o),t=s}n+=r;continue t}const o=new Map;return t.set(e.slice(n),o),o}return t},d=(t,e)=>{const[i,n]=c(t,e);if(void 0!==i)if(i.delete(s),0===i.size)a(n);else if(1===i.size){const[t,e]=i.entries().next().value;l(n,t,e)}},a=t=>{if(0===t.length)return;const[e,i]=f(t);if(e.delete(i),0===e.size)a(t.slice(0,-1));else if(1===e.size){const[i,n]=e.entries().next().value;i!==s&&l(t.slice(0,-1),i,n)}},l=(t,e,s)=>{if(0===t.length)return;const[i,n]=f(t);i.set(n+e,s),i.delete(n)},f=t=>t[t.length-1],m="or",_="and",g="and_not";class p{constructor(t){if(null==(null==t?void 0:t.fields))throw new Error('MiniSearch: option "fields" must be provided');const e=null==t.autoVacuum||!0===t.autoVacuum?M:t.autoVacuum;this._options={...z,...t,autoVacuum:e,searchOptions:{...b,...t.searchOptions||{}},autoSuggestOptions:{...I,...t.autoSuggestOptions||{}}},this._index=new r,this._documentCount=0,this._documentIds=new Map,this._idToShortId=new Map,this._fieldIds={},this._fieldLength=new Map,this._avgFieldLength=[],this._nextId=0,this._storedFields=new Map,this._dirtCount=0,this._currentVacuum=null,this._enqueuedVacuum=null,this._enqueuedVacuumConditions=F,this.addFields(this._options.fields)}add(t){const{extractField:e,stringifyField:s,tokenize:i,processTerm:n,fields:o,idField:r}=this._options,c=e(t,r);if(null==c)throw new Error(`MiniSearch: document does not have ID field "${r}"`);if(this._idToShortId.has(c))throw new Error(`MiniSearch: duplicate ID ${c}`);const h=this.addDocumentId(c);this.saveStoredFields(h,t);for(const r of o){const o=e(t,r);if(null==o)continue;const c=i(s(o,r),r),u=this._fieldIds[r],d=new Set(c).size;this.addFieldLength(h,u,this._documentCount-1,d);for(const t of c){const e=n(t,r);if(Array.isArray(e))for(const t of e)this.addTerm(u,h,t);else e&&this.addTerm(u,h,e)}}}addAll(t){for(const e of t)this.add(e)}addAllAsync(t,e={}){const{chunkSize:s=10}=e,i={chunk:[],promise:Promise.resolve()},{chunk:n,promise:o}=t.reduce((({chunk:t,promise:e},i,n)=>(t.push(i),(n+1)%s==0?{chunk:[],promise:e.then((()=>new Promise((t=>setTimeout(t,0))))).then((()=>this.addAll(t)))}:{chunk:t,promise:e})),i);return o.then((()=>this.addAll(n)))}remove(t){const{tokenize:e,processTerm:s,extractField:i,stringifyField:n,fields:o,idField:r}=this._options,c=i(t,r);if(null==c)throw new Error(`MiniSearch: document does not have ID field "${r}"`);const h=this._idToShortId.get(c);if(null==h)throw new Error(`MiniSearch: cannot remove document with ID ${c}: it is not in the index`);for(const r of o){const o=i(t,r);if(null==o)continue;const c=e(n(o,r),r),u=this._fieldIds[r],d=new Set(c).size;this.removeFieldLength(h,u,this._documentCount,d);for(const t of c){const e=s(t,r);if(Array.isArray(e))for(const t of e)this.removeTerm(u,h,t);else e&&this.removeTerm(u,h,e)}}this._storedFields.delete(h),this._documentIds.delete(h),this._idToShortId.delete(c),this._fieldLength.delete(h),this._documentCount-=1}removeAll(t){if(t)for(const e of t)this.remove(e);else{if(arguments.length>0)throw new Error("Expected documents to be present. Omit the argument to remove all documents.");this._index=new r,this._documentCount=0,this._documentIds=new Map,this._idToShortId=new Map,this._fieldLength=new Map,this._avgFieldLength=[],this._storedFields=new Map,this._nextId=0}}discard(t){const e=this._idToShortId.get(t);if(null==e)throw new Error(`MiniSearch: cannot discard document with ID ${t}: it is not in the index`);this._idToShortId.delete(t),this._documentIds.delete(e),this._storedFields.delete(e),(this._fieldLength.get(e)||[]).forEach(((t,s)=>{this.removeFieldLength(e,s,this._documentCount,t)})),this._fieldLength.delete(e),this._documentCount-=1,this._dirtCount+=1,this.maybeAutoVacuum()}maybeAutoVacuum(){if(!1===this._options.autoVacuum)return;const{minDirtFactor:t,minDirtCount:e,batchSize:s,batchWait:i}=this._options.autoVacuum;this.conditionalVacuum({batchSize:s,batchWait:i},{minDirtCount:e,minDirtFactor:t})}discardAll(t){const e=this._options.autoVacuum;try{this._options.autoVacuum=!1;for(const e of t)this.discard(e)}finally{this._options.autoVacuum=e}this.maybeAutoVacuum()}replace(t){const{idField:e,extractField:s}=this._options,i=s(t,e);this.discard(i),this.add(t)}vacuum(t={}){return this.conditionalVacuum(t)}conditionalVacuum(t,e){return this._currentVacuum?(this._enqueuedVacuumConditions=this._enqueuedVacuumConditions&&e,null!=this._enqueuedVacuum||(this._enqueuedVacuum=this._currentVacuum.then((()=>{const e=this._enqueuedVacuumConditions;return this._enqueuedVacuumConditions=F,this.performVacuuming(t,e)}))),this._enqueuedVacuum):!1===this.vacuumConditionsMet(e)?Promise.resolve():(this._currentVacuum=this.performVacuuming(t),this._currentVacuum)}async performVacuuming(t,e){const s=this._dirtCount;if(this.vacuumConditionsMet(e)){const e=t.batchSize||S.batchSize,i=t.batchWait||S.batchWait;let n=1;for(const[t,s]of this._index){for(const[t,e]of s)for(const[i]of e)this._documentIds.has(i)||(e.size<=1?s.delete(t):e.delete(i));0===this._index.get(t).size&&this._index.delete(t),n%e==0&&await new Promise((t=>setTimeout(t,i))),n+=1}this._dirtCount-=s}await null,this._currentVacuum=this._enqueuedVacuum,this._enqueuedVacuum=null}vacuumConditionsMet(t){if(null==t)return!0;let{minDirtCount:e,minDirtFactor:s}=t;return e=e||M.minDirtCount,s=s||M.minDirtFactor,this.dirtCount>=e&&this.dirtFactor>=s}get isVacuuming(){return null!=this._currentVacuum}get dirtCount(){return this._dirtCount}get dirtFactor(){return this._dirtCount/(1+this._documentCount+this._dirtCount)}has(t){return this._idToShortId.has(t)}getStoredFields(t){const e=this._idToShortId.get(t);if(null!=e)return this._storedFields.get(e)}search(t,e={}){const{searchOptions:s}=this._options,i={...s,...e},n=this.executeQuery(t,e),o=[];for(const[t,{score:e,terms:s,match:r}]of n){const n=s.length||1,c={id:this._documentIds.get(t),score:e*n,terms:Object.keys(r),queryTerms:s,match:r};Object.assign(c,this._storedFields.get(t)),(null==i.filter||i.filter(c))&&o.push(c)}return t===p.wildcard&&null==i.boostDocument||o.sort(V),o}autoSuggest(t,e={}){e={...this._options.autoSuggestOptions,...e};const s=new Map;for(const{score:i,terms:n}of this.search(t,e)){const t=n.join(" "),e=s.get(t);null!=e?(e.score+=i,e.count+=1):s.set(t,{score:i,terms:n,count:1})}const i=[];for(const[t,{score:e,terms:n,count:o}]of s)i.push({suggestion:t,terms:n,score:e/o});return i.sort(V),i}get documentCount(){return this._documentCount}get termCount(){return this._index.size}static loadJSON(t,e){if(null==e)throw new Error("MiniSearch: loadJSON should be given the same options used when serializing the index");return this.loadJS(JSON.parse(t),e)}static async loadJSONAsync(t,e){if(null==e)throw new Error("MiniSearch: loadJSON should be given the same options used when serializing the index");return this.loadJSAsync(JSON.parse(t),e)}static getDefault(t){if(z.hasOwnProperty(t))return w(z,t);throw new Error(`MiniSearch: unknown option "${t}"`)}static loadJS(t,e){const{index:s,documentIds:i,fieldLength:n,storedFields:o,serializationVersion:r}=t,c=this.instantiateMiniSearch(t,e);c._documentIds=T(i),c._fieldLength=T(n),c._storedFields=T(o);for(const[t,e]of c._documentIds)c._idToShortId.set(e,t);for(const[t,e]of s){const s=new Map;for(const t of Object.keys(e)){let i=e[t];1===r&&(i=i.ds),s.set(parseInt(t,10),T(i))}c._index.set(t,s)}return c}static async loadJSAsync(t,e){const{index:s,documentIds:i,fieldLength:n,storedFields:o,serializationVersion:r}=t,c=this.instantiateMiniSearch(t,e);c._documentIds=await L(i),c._fieldLength=await L(n),c._storedFields=await L(o);for(const[t,e]of c._documentIds)c._idToShortId.set(e,t);let h=0;for(const[t,e]of s){const s=new Map;for(const t of Object.keys(e)){let i=e[t];1===r&&(i=i.ds),s.set(parseInt(t,10),await L(i))}++h%1e3==0&&await E(0),c._index.set(t,s)}return c}static instantiateMiniSearch(t,e){const{documentCount:s,nextId:i,fieldIds:n,averageFieldLength:o,dirtCount:c,serializationVersion:h}=t;if(1!==h&&2!==h)throw new Error("MiniSearch: cannot deserialize an index created with an incompatible version");const u=new p(e);return u._documentCount=s,u._nextId=i,u._idToShortId=new Map,u._fieldIds=n,u._avgFieldLength=o,u._dirtCount=c||0,u._index=new r,u}executeQuery(t,e={}){if(t===p.wildcard)return this.executeWildcardQuery(e);if("string"!=typeof t){const s={...e,...t,queries:void 0},i=t.queries.map((t=>this.executeQuery(t,s)));return this.combineResults(i,s.combineWith)}const{tokenize:s,processTerm:i,searchOptions:n}=this._options,o={tokenize:s,processTerm:i,...n,...e},{tokenize:r,processTerm:c}=o,h=r(t).flatMap((t=>c(t))).filter((t=>!!t)).map(x(o)).map((t=>this.executeQuerySpec(t,o)));return this.combineResults(h,o.combineWith)}executeQuerySpec(t,e){const s={...this._options.searchOptions,...e},i=(s.fields||this._options.fields).reduce(((t,e)=>({...t,[e]:w(s.boost,e)||1})),{}),{boostDocument:n,weights:o,maxFuzzy:r,bm25:c}=s,{fuzzy:h,prefix:u}={...b.weights,...o},d=this._index.get(t.term),a=this.termResults(t.term,t.term,1,t.termBoost,d,i,n,c);let l,f;if(t.prefix&&(l=this._index.atPrefix(t.term)),t.fuzzy){const e=!0===t.fuzzy?.2:t.fuzzy,s=e<1?Math.min(r,Math.round(t.term.length*e)):e;s&&(f=this._index.fuzzyGet(t.term,s))}if(l)for(const[e,s]of l){const o=e.length-t.term.length;if(!o)continue;null==f||f.delete(e);const r=u*e.length/(e.length+.3*o);this.termResults(t.term,e,r,t.termBoost,s,i,n,c,a)}if(f)for(const e of f.keys()){const[s,o]=f.get(e);if(!o)continue;const r=h*e.length/(e.length+o);this.termResults(t.term,e,r,t.termBoost,s,i,n,c,a)}return a}executeWildcardQuery(t){const e=new Map,s={...this._options.searchOptions,...t};for(const[t,i]of this._documentIds){const n=s.boostDocument?s.boostDocument(i,"",this._storedFields.get(t)):1;e.set(t,{score:n,terms:[],match:{}})}return e}combineResults(t,e=m){if(0===t.length)return new Map;const s=e.toLowerCase(),i=y[s];if(!i)throw new Error(`Invalid combination operator: ${e}`);return t.reduce(i)||new Map}toJSON(){const t=[];for(const[e,s]of this._index){const i={};for(const[t,e]of s)i[t]=Object.fromEntries(e);t.push([e,i])}return{documentCount:this._documentCount,nextId:this._nextId,documentIds:Object.fromEntries(this._documentIds),fieldIds:this._fieldIds,fieldLength:Object.fromEntries(this._fieldLength),averageFieldLength:this._avgFieldLength,storedFields:Object.fromEntries(this._storedFields),dirtCount:this._dirtCount,index:t,serializationVersion:2}}termResults(t,e,s,i,n,o,r,c,h=new Map){if(null==n)return h;for(const u of Object.keys(o)){const d=o[u],a=this._fieldIds[u],l=n.get(a);if(null==l)continue;let f=l.size;const m=this._avgFieldLength[a];for(const n of l.keys()){if(!this._documentIds.has(n)){this.removeTerm(a,n,e),f-=1;continue}const o=r?r(this._documentIds.get(n),e,this._storedFields.get(n)):1;if(!o)continue;const _=l.get(n),g=this._fieldLength.get(n)[a],p=s*i*d*o*v(_,f,this._documentCount,g,m,c),y=h.get(n);if(y){y.score+=p,k(y.terms,t);const s=w(y.match,e);s?s.push(u):y.match[e]=[u]}else h.set(n,{score:p,terms:[t],match:{[e]:[u]}})}}return h}addTerm(t,e,s){const i=this._index.fetch(s,O);let n=i.get(t);if(null==n)n=new Map,n.set(e,1),i.set(t,n);else{const t=n.get(e);n.set(e,(t||0)+1)}}removeTerm(t,e,s){if(!this._index.has(s))return void this.warnDocumentChanged(e,t,s);const i=this._index.fetch(s,O),n=i.get(t);null==n||null==n.get(e)?this.warnDocumentChanged(e,t,s):n.get(e)<=1?n.size<=1?i.delete(t):n.delete(e):n.set(e,n.get(e)-1),0===this._index.get(s).size&&this._index.delete(s)}warnDocumentChanged(t,e,s){for(const i of Object.keys(this._fieldIds))if(this._fieldIds[i]===e)return void this._options.logger("warn",`MiniSearch: document with ID ${this._documentIds.get(t)} has changed before removal: term "${s}" was not present in field "${i}". Removing a document after it has changed can corrupt the index!`,"version_conflict")}addDocumentId(t){const e=this._nextId;return this._idToShortId.set(t,e),this._documentIds.set(e,t),this._documentCount+=1,this._nextId+=1,e}addFields(t){for(let e=0;e<t.length;e++)this._fieldIds[t[e]]=e}addFieldLength(t,e,s,i){let n=this._fieldLength.get(t);null==n&&this._fieldLength.set(t,n=[]),n[e]=i;const o=(this._avgFieldLength[e]||0)*s+i;this._avgFieldLength[e]=o/(s+1)}removeFieldLength(t,e,s,i){if(1===s)return void(this._avgFieldLength[e]=0);const n=this._avgFieldLength[e]*s-i;this._avgFieldLength[e]=n/(s-1)}saveStoredFields(t,e){const{storeFields:s,extractField:i}=this._options;if(null==s||0===s.length)return;let n=this._storedFields.get(t);null==n&&this._storedFields.set(t,n={});for(const t of s){const s=i(e,t);void 0!==s&&(n[t]=s)}}}p.wildcard=Symbol("*");const w=(t,e)=>Object.prototype.hasOwnProperty.call(t,e)?t[e]:void 0,y={[m]:(t,e)=>{for(const s of e.keys()){const i=t.get(s);if(null==i)t.set(s,e.get(s));else{const{score:t,terms:n,match:o}=e.get(s);i.score=i.score+t,i.match=Object.assign(i.match,o),C(i.terms,n)}}return t},[_]:(t,e)=>{const s=new Map;for(const i of e.keys()){const n=t.get(i);if(null==n)continue;const{score:o,terms:r,match:c}=e.get(i);C(n.terms,r),s.set(i,{score:n.score+o,terms:n.terms,match:Object.assign(n.match,c)})}return s},[g]:(t,e)=>{for(const s of e.keys())t.delete(s);return t}},v=(t,e,s,i,n,o)=>{const{k:r,b:c,d:h}=o;return Math.log(1+(s-e+.5)/(e+.5))*(h+t*(r+1)/(t+r*(1-c+c*i/n)))},x=t=>(e,s,i)=>({term:e,fuzzy:"function"==typeof t.fuzzy?t.fuzzy(e,s,i):t.fuzzy||!1,prefix:"function"==typeof t.prefix?t.prefix(e,s,i):!0===t.prefix,termBoost:"function"==typeof t.boostTerm?t.boostTerm(e,s,i):1}),z={idField:"id",extractField:(t,e)=>t[e],stringifyField:(t,e)=>t.toString(),tokenize:t=>t.split(D),processTerm:t=>t.toLowerCase(),fields:void 0,searchOptions:void 0,storeFields:[],logger:(t,e)=>{"function"==typeof(null===console||void 0===console?void 0:console[t])&&console[t](e)},autoVacuum:!0},b={combineWith:m,prefix:!1,fuzzy:!1,maxFuzzy:6,boost:{},weights:{fuzzy:.45,prefix:.375},bm25:{k:1.2,b:.7,d:.5}},I={combineWith:"and",prefix:(t,e,s)=>e===s.length-1},S={batchSize:1e3,batchWait:10},F={minDirtFactor:.1,minDirtCount:20},M={...S,...F},k=(t,e)=>{t.includes(e)||t.push(e)},C=(t,e)=>{for(const s of e)t.includes(s)||t.push(s)},V=({score:t},{score:e})=>e-t,O=()=>new Map,T=t=>{const e=new Map;for(const s of Object.keys(t))e.set(parseInt(s,10),t[s]);return e},L=async t=>{const e=new Map;let s=0;for(const i of Object.keys(t))e.set(parseInt(i,10),t[i]),++s%1e3==0&&await E(0);return e},E=t=>new Promise((e=>setTimeout(e,t))),D=/[\n\r\p{Z}\p{P}]+/u;return p}));
//# sourceMappingURL=/sm/1e4d3c573a14b2678ad5755d10141fbd85cba14ae591344bb984b98576ea9860.map
/* StudyFlow — بحث فوري موحّد يعمل بدون إنترنت.
   MiniSearch (MIT) — https://github.com/lucaong/minisearch
   يبحث في: المهام، ملفات PDF، الملخصات، الاختبارات، بنك الأسئلة، الرزم،
   البطاقات، الخرائط الذهنية، محادثة المساعد، وكلماتك الصينية.
   Ctrl+K أو زر 🔍 لفتحه. كل البيانات محلية على جهازك. */
(function () {
  'use strict';
  if (window.__sfSearchReady) return;
  window.__sfSearchReady = true;

  var MiniSearch = window.MiniSearch;
  if (!MiniSearch) return;

  var TYPES = {
    task:      { label: 'مهمة',        page: 'جدول المذاكرة',      icon: '📋' },
    pdf:       { label: 'ملف',          page: 'مكتبة الملفات',      icon: '📄' },
    summary:   { label: 'ملخص',         page: 'الملخصات والشروحات', icon: '📝' },
    quiz:      { label: 'اختبار',       page: 'الاختبارات',         icon: '❓' },
    bank:      { label: 'سؤال',         page: 'بنك الأسئلة',        icon: '🗂' },
    deck:      { label: 'رزمة',         page: 'بطاقات المراجعة',    icon: '🎴' },
    card:      { label: 'بطاقة',        page: 'بطاقات المراجعة',    icon: '🃏' },
    map:       { label: 'خريطة ذهنية',  page: 'الخرائط الذهنية',    icon: '🗺' },
    chat:      { label: 'محادثة',       page: 'المساعد الذكي',      icon: '💬' },
    zh:        { label: 'كلمة صينية',   page: 'الصينية',            icon: '🈶' }
  };

  function read(key) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }
  function list(key) {
    var v = read(key);
    return Array.isArray(v) ? v : [];
  }
  function clean(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }

  /* ---------- تطبيع عربي + تقسيم كلمات (يدعم الصينية والكورية واليابانية) ---------- */
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0629/g, '\u0647')
      .toLowerCase();
  }
  var CJK = /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/;
  function tokenize(text) {
    var raw = norm(text).split(/[^\p{L}\p{N}]+/u);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i];
      if (!w) continue;
      out.push(w);
      if (CJK.test(w) && w.length > 1) {
        for (var j = 0; j < w.length; j++) {
          out.push(w.charAt(j));
          if (j + 1 < w.length) out.push(w.substr(j, 2));
        }
      }
    }
    return out;
  }

  /* ---------- تجميع العناصر من بيانات التطبيق ---------- */
  function treeText(node, depth, acc) {
    if (!node || depth > 6) return acc;
    acc.push(clean(node.text || node.title || ''));
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) treeText(kids[i], depth + 1, acc);
    return acc;
  }

  function collect() {
    var docs = [], seen = {};
    function add(type, title, body, ts, key) {
      title = clean(title);
      body = clean(body);
      if (!title && !body) return;
      if (key) { if (seen[type + key]) return; seen[type + key] = 1; }
      docs.push({
        id: type + ':' + docs.length,
        type: type,
        title: title || body.slice(0, 70),
        body: body,
        ts: Number(ts) || 0
      });
    }

    list('sf_tasks').forEach(function (t) {
      add('task', t.title, [t.subject, t.notes, t.date, t.time].join(' '), t.createdAt, t.id);
    });
    list('sf_pdfs').forEach(function (p) {
      add('pdf', p.name || p.title, '', p.ts || p.createdAt, p.id);
    });
    list('sf_summaries').forEach(function (s) {
      add('summary', s.title, String(s.content || '').slice(0, 6000), s.ts, s.id);
    });
    list('sf_quizzes').forEach(function (q) {
      var qs = Array.isArray(q.questions) ? q.questions : [];
      var body = qs.map(function (x) {
        return clean(x.q) + ' ' + (Array.isArray(x.options) ? x.options.join(' ') : '');
      }).join(' ');
      add('quiz', q.title, body, q.ts || q.createdAt, q.id);
    });
    list('sf_bank').forEach(function (b) {
      add('bank', b.q || b.question || b.title,
        [b.subject, Array.isArray(b.options) ? b.options.join(' ') : ''].join(' '), b.ts || b.createdAt, b.id);
    });
    list('sf_decks').forEach(function (d) {
      add('deck', d.title || d.name, '', d.createdAt, d.id);
    });
    list('sf_cards').forEach(function (c) {
      add('card', c.front, [c.back, c.notes].join(' '), c.createdAt, c.id);
    });
    list('sf_maps').forEach(function (m) {
      add('map', m.title, treeText(m.root, 0, []).join(' '), m.createdAt, m.id);
    });
    list('sf_chat').forEach(function (m) {
      var body = String(m.content || '');
      if (!body) return;
      add('chat', body.slice(0, 80), body, m.ts);
    });
    list('sf_zh_custom').forEach(function (w) {
      add('zh', [w.zh, w.py].filter(Boolean).join(' — '), [w.ar, w.arP, w.meaning].filter(Boolean).join(' '), 0, w.zh);
    });
    return docs;
  }

  /* ---------- بناء الفهرس ---------- */
  var index = null, indexedCount = 0, indexSignature = '';

  function signature() {
    var keys = ['sf_tasks', 'sf_pdfs', 'sf_summaries', 'sf_quizzes', 'sf_bank', 'sf_decks',
      'sf_cards', 'sf_maps', 'sf_chat', 'sf_zh_custom'];
    var sig = '';
    for (var i = 0; i < keys.length; i++) {
      var raw = localStorage.getItem(keys[i]) || '';
      sig += keys[i] + ':' + raw.length + ';';
    }
    return sig;
  }

  function buildIndex(force) {
    var sig = signature();
    if (index && !force && sig === indexSignature) return index;
    var docs = collect();
    var ms = new MiniSearch({
      fields: ['title', 'body'],
      storeFields: ['type', 'title', 'body', 'ts'],
      tokenize: tokenize,
      processTerm: function (t) { return t; },
      searchOptions: {
        boost: { title: 4 },
        fuzzy: 0.2,
        prefix: true,
        combineWith: 'AND'
      }
    });
    ms.addAll(docs);
    index = ms;
    indexedCount = docs.length;
    indexSignature = sig;
    return ms;
  }

  /* ---------- واجهة البحث ---------- */
  var overlay = null, input = null, listEl = null, statusEl = null, activeIdx = -1, currentResults = [];

  function injectStyles() {
    if (document.getElementById('sfSearchCss')) return;
    var st = document.createElement('style');
    st.id = 'sfSearchCss';
    st.textContent = [
      '#sfSearchFab{position:fixed;bottom:18px;left:18px;z-index:99990;width:52px;height:52px;border-radius:50%;',
      'border:0;background:#6485f4;color:#fff;font-size:22px;line-height:1;cursor:pointer;',
      'box-shadow:0 8px 22px rgba(17,24,39,.32);display:flex;align-items:center;justify-content:center;',
      'font-family:Cairo,Tahoma,sans-serif;transition:transform .15s}',
      '#sfSearchFab:active{transform:scale(.94)}',
      '#sfSearchOverlay{position:fixed;inset:0;z-index:100002;background:rgba(17,24,39,.55);',
      'display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px 12px;',
      'font-family:Cairo,Tahoma,sans-serif;direction:rtl}',
      '#sfSearchPanel{width:min(680px,100%);max-height:84vh;background:#fff;border-radius:18px;',
      'box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden}',
      '#sfSearchHead{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #e5e7eb}',
      '#sfSearchInput{flex:1;border:0;outline:0;font-family:Cairo,Tahoma,sans-serif;font-size:17px;',
      'color:#111827;background:transparent;text-align:right}',
      '#sfSearchClose{border:0;background:#f3f4f6;color:#4b5563;border-radius:10px;width:32px;height:32px;',
      'font-size:15px;cursor:pointer;flex:none}',
      '#sfSearchList{overflow-y:auto;overflow-x:hidden;padding:6px}',
      '.sf-sr{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;cursor:pointer;box-sizing:border-box;max-width:100%;overflow:hidden;',
      'border:0;background:transparent;width:100%;text-align:right;font-family:Cairo,Tahoma,sans-serif}',
      '.sf-sr.on{background:#eef2ff}',
      '.sf-sr .sf-ic{font-size:18px;line-height:1.4;flex:none}',
      '.sf-sr .sf-tx{min-width:0;flex:1}',
      '.sf-sr .sf-ttl{font-size:15px;font-weight:700;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.sf-sr .sf-sub{font-size:12.5px;color:#6b7280;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.sf-sr .sf-badge{font-size:11px;font-weight:700;color:#4f46e5;background:#eef2ff;border-radius:8px;padding:2px 8px;flex:none;margin-top:2px}',
      '.sf-sr mark{background:#fde68a;color:inherit;border-radius:3px;padding:0 1px}',
      '#sfSearchStatus{padding:10px 16px 14px;font-size:12.5px;color:#6b7280;border-top:1px solid #f3f4f6;text-align:center}',
      '#sfSearchEmpty{padding:26px 18px;text-align:center;color:#6b7280;font-size:14px;line-height:1.9}',
      '.sf-flash{outline:3px solid #6485f4 !important;outline-offset:4px;border-radius:10px;transition:outline .2s}',
      '@media(max-width:600px){#sfSearchOverlay{padding:0}#sfSearchPanel{width:100%;max-height:100vh;height:100vh;border-radius:0}}'
    ].join('');
    document.head.appendChild(st);
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function snippet(text, terms) {
    var t = String(text || '');
    if (!t) return '';
    var low = t.toLowerCase(), pos = -1;
    for (var i = 0; i < terms.length; i++) {
      var p = low.indexOf(String(terms[i]).toLowerCase());
      if (p >= 0 && (pos < 0 || p < pos)) pos = p;
    }
    var start = pos > 60 ? pos - 60 : 0;
    var cut = t.slice(start, start + 160);
    var html = esc((start > 0 ? '…' : '') + cut + (t.length > start + 160 ? '…' : ''));
    for (var j = 0; j < terms.length; j++) {
      var term = String(terms[j]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (term.length < 2) continue;
      try {
        html = html.replace(new RegExp('(' + term + ')', 'gi'), '<mark>$1</mark>');
      } catch (e) {}
    }
    return html;
  }

  function renderResults(q, terms) {
    if (!listEl) return;
    listEl.innerHTML = '';
    activeIdx = -1;
    if (!q) {
      var hint = document.createElement('div');
      hint.id = 'sfSearchEmpty';
      hint.innerHTML = 'اكتب حرفين على الأقل…<br><span style="font-size:12.5px">' +
        'أبحث داخل ' + indexedCount + ' عنصر محفوظ على جهازك — المهام، الملفات، الملخصات، البطاقات، الخرائط والمحادثات.</span>';
      listEl.appendChild(hint);
      return;
    }
    if (!currentResults.length) {
      var none = document.createElement('div');
      none.id = 'sfSearchEmpty';
      none.innerHTML = 'لا نتائج لـ «' + esc(q) + '»<br><span style="font-size:12.5px">جرّب كلمة أقصر أو جزءًا من الكلمة.</span>';
      listEl.appendChild(none);
      return;
    }
    currentResults.forEach(function (r, i) {
      var meta = TYPES[r.type] || { label: '', page: '', icon: '•' };
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sf-sr';
      btn.setAttribute('data-i', String(i));
      btn.innerHTML = '<span class="sf-ic">' + meta.icon + '</span>' +
        '<span class="sf-tx"><span class="sf-ttl">' + esc(r.title) + '</span>' +
        '<span class="sf-sub">' + (snippet(r.body, terms) || esc(meta.page)) + '</span></span>' +
        '<span class="sf-badge">' + esc(meta.label) + '</span>';
      btn.onclick = function () { choose(i); };
      listEl.appendChild(btn);
    });
  }

  function setActive(i) {
    if (!listEl) return;
    var items = listEl.querySelectorAll('.sf-sr');
    if (!items.length) return;
    if (i < 0) i = items.length - 1;
    if (i >= items.length) i = 0;
    activeIdx = i;
    for (var k = 0; k < items.length; k++) items[k].classList.toggle('on', k === i);
    try { items[i].scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  function navClick(page) {
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
      var t = clean(items[i].textContent);
      if (t === page || t.indexOf(page) === 0) { items[i].click(); return true; }
    }
    var all = document.querySelectorAll('button,a,[role="button"]');
    for (var j = 0; j < all.length; j++) {
      if (clean(all[j].textContent) === page) { all[j].click(); return true; }
    }
    return false;
  }

  function flash(title) {
    if (!title) return;
    var needle = clean(title).slice(0, 40);
    if (!needle) return;
    var nodes = document.querySelectorAll('.content *, main *');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length > 3) continue;
      var t = clean(el.textContent);
      if (t && t.length < 300 && t.indexOf(needle) >= 0) {
        try {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          el.classList.add('sf-flash');
          setTimeout(function () { el.classList.remove('sf-flash'); }, 2200);
        } catch (e) {}
        return;
      }
    }
  }

  function choose(i) {
    var r = currentResults[i];
    if (!r) return;
    var meta = TYPES[r.type] || {};
    var title = r.title;
    close();
    if (meta.page) navClick(meta.page);
    setTimeout(function () { flash(title); }, 420);
  }

  function close() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null; input = null; listEl = null; statusEl = null; activeIdx = -1;
  }

  function run() {
    var q = clean(input.value);
    var terms = tokenize(q);
    var ms = buildIndex(false);
    currentResults = [];
    if (q.length >= 2) {
      try {
        currentResults = ms.search(q, {
          boost: { title: 4 },
          fuzzy: 0.2,
          prefix: true,
          combineWith: 'AND'
        }).slice(0, 40);
      } catch (e) { currentResults = []; }
    }
    renderResults(q.length >= 2 ? q : '', terms);
    if (statusEl) {
      statusEl.textContent = q.length >= 2
        ? (currentResults.length ? currentResults.length + ' نتيجة · ↑↓ للتنقل و Enter للفتح' : 'لا نتائج')
        : indexedCount + ' عنصر مفهرس · يعمل بدون إنترنت';
    }
  }

  function open() {
    if (overlay) { try { input.focus(); } catch (e) {} return; }
    injectStyles();
    try { buildIndex(true); } catch (e) {}

    overlay = document.createElement('div');
    overlay.id = 'sfSearchOverlay';

    var panel = document.createElement('div');
    panel.id = 'sfSearchPanel';

    var head = document.createElement('div');
    head.id = 'sfSearchHead';

    var mag = document.createElement('span');
    mag.textContent = '🔍';
    mag.style.cssText = 'font-size:18px;flex:none';

    input = document.createElement('input');
    input.id = 'sfSearchInput';
    input.type = 'text';
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('inputmode', 'search');
    input.setAttribute('enterkeyhint', 'search');
    input.setAttribute('placeholder', 'ابحث في كل شيء… (Ctrl+K)');

    var x = document.createElement('button');
    x.id = 'sfSearchClose';
    x.type = 'button';
    x.setAttribute('aria-label', 'إغلاق');
    x.textContent = '✕';
    x.onclick = close;

    head.appendChild(mag);
    head.appendChild(input);
    head.appendChild(x);

    listEl = document.createElement('div');
    listEl.id = 'sfSearchList';

    statusEl = document.createElement('div');
    statusEl.id = 'sfSearchStatus';
    statusEl.textContent = 'بحث فوري بواسطة MiniSearch (MIT)';

    panel.appendChild(head);
    panel.appendChild(listEl);
    panel.appendChild(statusEl);
    overlay.appendChild(panel);

    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) close();
    });

    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        choose(activeIdx < 0 ? 0 : activeIdx);
      } else if (e.key === 'Escape') { close(); }
    });

    document.body.appendChild(overlay);
    run();
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
  }

  function addFab() {
    if (document.getElementById('sfSearchFab') || !document.body) return;
    injectStyles();
    var b = document.createElement('button');
    b.id = 'sfSearchFab';
    b.type = 'button';
    b.setAttribute('aria-label', 'بحث سريع في كل شيء');
    b.setAttribute('title', 'بحث سريع (Ctrl+K)');
    b.textContent = '🔍';
    b.onclick = open;
    document.body.appendChild(b);
    setInterval(function () {
      var inst = document.getElementById('sfInstallBtn');
      b.style.bottom = inst ? '84px' : '18px';
    }, 1500);
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      open();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(addFab, 900); });
  } else {
    setTimeout(addFab, 900);
  }
  // إعادة المحاولة لو التطبيق اشتغل متأخر
  setTimeout(addFab, 3500);
})();
