// Tries every level again and again like a player who does not know the answer, and counts the tries.
// Used to put the levels of a chapter in order. Run it with tools/bots.py levels.
#define main lgmain
#include "levelgen.cpp"
#undef main
static int MAXPIECES=1500;
static double DEALW[4]={2,2,1,1.5};
static int SNIPSIZE=4,MAXSN=5,STARTSN=2; 
struct Rnd{int s;double next(){int S=(int)((unsigned)s+0x6d2b79f5u);unsigned u=(unsigned)S;unsigned t=(u^(u>>15))*(1u|u);t=(t+((t^(t>>7))*(61u|t)))^t;s=S;return (t^(t>>14))/4294967296.0;}};
static int famTot[7]={0,1,1,2,5,12,35};
static int EVERY=0;static double W_ST=6;struct G{u64 b=0;u64 st=0;array<int,10>t;int sn;bool inOrder=false;int score=0,placed=0;array<int,7>fam{};vector<u64>used;vector<int>log;};
static bool isU(const G&g,u64 c){return binary_search(g.used.begin(),g.used.end(),c);}
// pair up blob at seed
static int pairG(G&g,u64 seed){u64 me=flood(seed,g.b);u64 c=canon(me);if(isU(g,c))return 0;int n=__builtin_popcountll(me);u64 rest=g.b&~me;while(rest){u64 f=flood(rest&-rest,g.b);rest&=~f;if(__builtin_popcountll(f)==n&&canon(f)==c){g.b&=~(me|f);if(EVERY&&(g.log.size()+1)%EVERY==0){int bn=9;u64 bc=0;for(u64 q=f;q;q&=q-1){u64 c1=q&-q;int k=__builtin_popcountll(grow(c1)&~c1&~g.st);if(k<bn)bn=k,bc=c1;}g.st|=bc;}g.used.insert(lower_bound(g.used.begin(),g.used.end(),c),c);g.log.push_back(n);g.score+=n*n;if(n<=6&&++g.fam[n]==famTot[n])g.score+=n*n*famTot[n];if(n>=SNIPSIZE&&g.sn<MAXSN)g.sn++;return n;}}return 0;}
static int doPlace(G&g,int slot,u64 m){g.b|=m;g.t[slot]=-1;g.placed++;return pairG(g,m);}
static int doSnip(G&g,int cell){g.sn--;u64 c=1ull<<cell;g.b&=~c;const u64 b=g.b,side[4]={(c&NOTL)>>1,(c&NOTR)<<1,c>>W,(c<<W)&FULL};u64 seen=0;int tot=0;for(u64 q:side)if(q&b&~seen){seen|=flood(q,b);if(q&g.b)tot+=pairG(g,q);}return tot;}
static mt19937_64 br;
struct Mv{int slot;u64 m;}; // slot -1 = snip
static void acts(const G&g,vector<Mv>&o){o.clear();for(int s=0,first=1;s<10;s++){if(g.t[s]<0)continue;if(g.inOrder&&!first)break;first=0;bool dup=false;for(int q=0;q<s;q++)dup|=g.t[q]==g.t[s];if(dup)continue;for(u64 m:placeOf[g.t[s]])if(!(m&(g.b|g.st)))o.push_back({s,m});}}
static vector<u64> blobs(u64 b){vector<u64>r;while(b){u64 f=flood(b&-b,b);b&=~f;r.push_back(f);}return r;}
struct Bot{int kind;double wScore;int beam;double eager;};
// how well blobs can become twins with one more piece
static double potential(const G&g){auto bl=blobs(g.b);unordered_map<u64,int>have;double r=0;for(u64 f:bl)have[canon(f)]++;static const double kw[4]={.31,.31,.15,.23};
 u64 free=FULL&~g.b;map<u64,double>best;for(int k=0;k<4;k++)for(u64 m:placeOf[k]){if(m&(g.b|g.st))continue;u64 nb=grow(m)&g.b;u64 me=nb?flood(m,g.b|m):m;u64 c=canon(me);auto it=have.find(c);if(it==have.end()||isU(g,c))continue; // twin must not be part of me
   bool ok=false;for(u64 f:bl)if(!(f&me)&&canon(f)==c)ok=true;if(!ok)continue;double v=kw[k]*__builtin_popcountll(me);auto&x=best[c*4+k];x=max(x,v);}
 for(auto&[c,v]:best)r+=v;(void)free;return r;}

static double W_COST=2.2,W_OCC=.7,W_POT=1.5,W_BIG=.10,W_SN=4;
static map<pair<u64,u64>,int> cont;
// cells missing when small a lies inside big c (canonical 8-wide keys); 99 when it does not fit
static int missing(u64 a,u64 c){auto k=make_pair(a,c);auto it=cont.find(k);if(it!=cont.end())return it->second;int na=__builtin_popcountll(a),nc=__builtin_popcountll(c);int r=99;
 if(na<=nc){Pts p;for(u64 m=a;m;m&=m-1){int i=__builtin_ctzll(m);p.push_back({i%8,i/8});}
  for(int t=0;t<8&&r==99;t++){u64 q=norm8(tr(p,t));int w=0,h=0;for(u64 m=q;m;m&=m-1){int i=__builtin_ctzll(m);w=max(w,i%8);h=max(h,i/8);}for(int y=0;y+h<8&&r==99;y++)for(int x=0;x+w<8;x++)if(!((q<<(y*8+x))&~c)){r=nc-na;break;}}}
 if(cont.size()>2000000)cont.clear();cont[k]=r;return r;}
static double evalG(const G&g,const Bot&c,bool deep){int occ=__builtin_popcountll(g.b|g.st);double v=-W_OCC*occ-(occ>30?(occ-30)*1.2:0);auto bl=blobs(g.b);int n=bl.size();vector<u64>k(n);vector<int>z(n);vector<char>u(n);for(int i=0;i<n;i++)k[i]=canon(bl[i]),z[i]=__builtin_popcountll(bl[i]),u[i]=isU(g,k[i]);
 struct E{double c;int a,b;};vector<E>e;auto alone=[&](int i){return 1.2+z[i]/1.8+W_BIG*z[i]*z[i]+(u[i]?1.0:0);};
 for(int i=0;i<n;i++)for(int j=i+1;j<n;j++){int s=z[i]<=z[j]?i:j,q=i+j-s;int m=missing(k[s],k[q]);double x;if(m<99){x=m==0?2.2:0.5+m*.55; if(u[q])x+=1.6;}else{int d=z[q]-z[s];x=1.6+d*.5+.12*(z[q]);if(u[q])x+=.8;}
   // the twins need room between them
   if(grow(grow(bl[i]))&bl[j])x+=.25;e.push_back({x-alone(i)-alone(j),i,j});}
 sort(e.begin(),e.end(),[](auto&a,auto&b){return a.c<b.c;});vector<char>d(n);double cost=0;for(int i=0;i<n;i++)cost+=alone(i);for(auto&x:e)if(x.c<0&&!d[x.a]&&!d[x.b]){d[x.a]=d[x.b]=1;cost+=x.c;}
 v-=W_COST*cost;v+=g.sn*W_SN+c.wScore*g.score;if(EVERY)v-=W_ST*g.log.size()/(double)EVERY;if(deep)v+=potential(g)*W_POT;return v;}
struct Nd{G g;Mv first;double v;};
static Mv choose(const G&g,const Bot&c){vector<Mv>a;acts(g,a);
 if(c.kind==0){if(a.empty()){auto ns=g.b;vector<int>cs;while(ns){cs.push_back(__builtin_ctzll(ns));ns&=ns-1;}return{-1,(u64)cs[br()%cs.size()]};}return a[br()%a.size()];}
 if(c.kind==1||c.kind==2){ // takes a pair when seen; else a loose guess
   int bn=0;Mv ba{0,0};for(auto&x:a){G h=g;int n=doPlace(h,x.slot,x.m);if(n>bn&&(c.kind==2||br()%100<70)){bn=n;ba=x;}}
   if(bn)return ba;
   if(!a.empty()){if(c.kind==1)return a[br()%a.size()];double bv=-1e9;for(auto&x:a){G h=g;doPlace(h,x.slot,x.m);double v=evalG(h,c,false)+ (br()%1000)/1000.;if(v>bv){bv=v;ba=x;}}return ba;}
   u64 ns=g.b;double bv=-1e9;while(ns){int q=__builtin_ctzll(ns);ns&=ns-1;G h=g;doSnip(h,q);double v=evalG(h,c,false);if(v>bv){bv=v;ba={-1,(u64)q};}}return ba;}
 if(c.eager>0){Mv ba{-2,0};double bv=-1e18;for(auto&x:a){G h=g;if(doPlace(h,x.slot,x.m)){double v=evalG(h,c,true)+h.score*0.01;if(v>bv){bv=v;ba=x;}}}if(ba.slot!=-2)return ba;}
 // beam over the tray
 vector<Nd>cur;double bestV=-1e18;Mv best{-2,0};
 auto expand=[&](const G&h,const Mv*first,vector<Nd>&out){vector<Mv>b;acts(h,b);for(auto&x:b){Nd n{h,first?*first:x,0};doPlace(n.g,x.slot,x.m);n.v=evalG(n.g,c,false);out.push_back(move(n));}
  if(h.sn>0&&(b.empty()||__builtin_popcountll(h.b)>20)){u64 ns=h.b;while(ns){int q=__builtin_ctzll(ns);ns&=ns-1;Mv x{-1,(u64)q};Nd n{h,first?*first:x,0};int got=doSnip(n.g,q);if(!got&&!b.empty())continue;n.v=evalG(n.g,c,false);out.push_back(move(n));}}};
 vector<Nd>out;expand(g,nullptr,out);
 for(int d=0;d<3;d++){if(out.empty())break;size_t K=c.beam*4;if(out.size()>K){nth_element(out.begin(),out.begin()+K,out.end(),[](auto&a,auto&b){return a.v>b.v;});out.resize(K);}for(auto&n:out)n.v=evalG(n.g,c,true);sort(out.begin(),out.end(),[](auto&a,auto&b){return a.v>b.v;});if((int)out.size()>c.beam)out.resize(c.beam);
  if(d==2||c.beam==1){if(out[0].v>bestV){bestV=out[0].v;best=out[0].first;}break;}
  vector<Nd>nx;for(auto&n:out)expand(n.g,&n.first,nx);if(nx.empty()){best=out[0].first;break;}out=move(nx);best=out[0].first;}
 return best;}

// One try at a level by a player who sees pairs, prefers sensible places, and guesses the rest.
static double NOISE=3; static int LOOK=0;
static bool tryLevel(G g){
 for(int step=0;step<40;step++){
  bool left=false;for(int q:g.t)left|=q>=0;if(!g.b&&!left)return true;
  vector<Mv>a;acts(g,a);if(g.sn>0)for(u64 m=g.b;m;m&=m-1)a.push_back({-1,(u64)__builtin_ctzll(m)});if(a.empty())return false;
  if(LOOK==0){Mv x=a[br()%a.size()];if(x.slot<0)doSnip(g,x.m);else doPlace(g,x.slot,x.m);continue;}
  double bv=-1e18;G bg;for(auto&x:a){G h=g;int n=x.slot<0?doSnip(h,x.m):doPlace(h,x.slot,x.m);double u1=(br()%100000+1)/100001.;double v=evalG(h,Bot{},false)+NOISE*-log(-log(u1));
    if(v>bv){bv=v;bg=h;}}
  g=bg;}
 return false;}
int main(int argc,char**argv){string mode=argv[1];LOOK=atoi(argv[2]);NOISE=atof(argv[3]);int runs=atoi(argv[4]);long cap=atol(argv[5]);int part=atoi(argv[6]);W_SN=0;ifstream f(argv[7]);string line;int no=0;while(getline(f,line)){no++;if(no%4!=part)continue;stringstream ss(line);int w,h,s,k;string b,p;ss>>w>>h>>b>>p>>s>>k;setup(w,h);cm.clear();G g;g.t.fill(-1);g.sn=s;for(int i=0;i<w*h;i++){if(b[i]=='o')g.b|=1ull<<i;if(b[i]=='#'||b[i]=='_')g.st|=1ull<<i;}if(p[0]=='>')g.inOrder=true,p=p.substr(1);if(p!="-")for(size_t i=0;i<p.size();i++)g.t[i]=string(PN).find(p[i]);while(k--){string x;ss>>x;g.used.push_back(stoull(x,0,16));}sort(g.used.begin(),g.used.end());g.fam.fill(-999);MAXSN=0;mkPlace(0);
  br.seed(no);long tries=0,ok=0;for(;ok<runs&&tries<cap;){tries++;ok+=tryLevel(g);if(cm.size()>2000000)cm.clear();}
  printf("%d %ld %ld\n",no,tries,ok);fflush(stdout);}}
