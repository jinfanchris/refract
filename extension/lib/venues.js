// 会议和期刊的级别，2026 年 12 月整理一次，打标签时直接查这张表，不联网。
// CCF：《中国计算机学会推荐国际学术会议和期刊目录》2026 年版，数据取自 CCFrank4dblp
//      （https://github.com/WenyanLiu/CCFrank4dblp ，MIT License，Copyright (c) 2019-2023 WenyanLiu）。
// CORE：ICORE2026 官方导出（https://portal.core.edu.au/conf-ranks/ ）；它没有评级的，用 ccfddl.com 记录的级别补上。
// 会议部分和 https://ccfddl.com 逐条核对过。最后几十行是常见但不在两份目录里的期刊和会议，只有缩写，没有级别。
// 每行：通用缩写|全名|别的叫法（分号分开）|DBLP 编号（逗号分开）|CCF|CORE
export const VENUES = `
TOCS|ACM Transactions on Computer Systems||journals/tocs|A|
TOS|ACM Transactions on Storage||journals/tos|A|
TCAD|IEEE Transactions on Computer-Aided Design of Integrated Circuits and Systems||journals/tcad|A|
TC|IEEE Transactions on Computers||journals/tc|A|
TPDS|IEEE Transactions on Parallel and Distributed Systems||journals/tpds|A|
TACO|ACM Transactions on Architecture and Code Optimization||journals/taco|A|
TAAS|ACM Transactions on Autonomous and Adaptive Systems||journals/taas|B|
TODAES|ACM Transactions on Design Automation of Electronic Systems||journals/todaes|B|
TECS|ACM Transactions on Embedded Computing Systems||journals/tecs|B|
TRETS|ACM Transactions on Reconfigurable Technology and Systems||journals/trets|B|
TVLSI|IEEE Transactions on Very Large Scale Integration (VLSI) Systems||journals/tvlsi|B|
JPDC|Journal of Parallel and Distributed Computing||journals/jpdc|B|
JSA|Journal of Systems Architecture: Embedded Software Design||journals/jsa|B|
ParCo|Parallel Computing||conf/parco|B|
Parallel Comput.|Parallel Computing||journals/pc|B|
Perform. Eval.|Performance Evaluation: An International Journal|Performance Evaluation|journals/pe|B|
TCC|IEEE Transactions on Cloud Computing||journals/tcc|B|
JETC|ACM Journal on Emerging Technologies in Computing Systems||journals/jetc|C|
CCPE|Concurrency and Computation: Practice and Experience||journals/concurrency|C|
Distrib. Comput.|Distributed Computing|DC|journals/dc|C|
FGCS|Future Generation Computer Systems||journals/fgcs|C|
Integration|Integration, the VLSI Journal||journals/integration|C|
JETTA|Journal of Electronic Testing-Theory and Applications||journals/et|C|
JGC|Journal of Grid computing||journals/grid|C|
RTS|Real-Time Systems||journals/rts|C|
TJSC|The Journal of Supercomputing||journals/tjs|C|
TCASI|IEEE Transactions on Circuits and Systems I: Regular Papers||journals/tcasI|C|
CCF-THPC|CCF Transactions on High Performance Computing||journals/ccfthpc|C|
TSUSC|IEEE Transactions on Sustainable Computing||journals/tsusc|C|
PPoPP|ACM SIGPLAN Symposium on Principles & Practice of Parallel Programming||conf/ppopp|A|B
FAST|USENIX Conference on File and Storage Technologies||conf/fast|A|A
DAC|Design Automation Conference||conf/dac|A|A*
HPCA|IEEE International Symposium on High Performance Computer Architecture||conf/hpca|A|A*
MICRO|IEEE/ACM International Symposium on Microarchitecture||conf/micro|A|A*
SC|International Conference for High Performance Computing, Networking, Storage, and Analysis|Supercomputing|conf/sc|A|A
ASPLOS|International Conference on Architectural Support for Programming Languages and Operating Systems||conf/asplos|A|A*
ISCA|International Symposium on Computer Architecture||conf/isca|A|A*
ATC|ACM SIGOPS Annual Technical Conference|ACM SIGOPS ATC;USENIX ATC;USENIX Annual Technical Conference|conf/usenix|A|A
EuroSys|European Conference on Computer Systems||conf/eurosys|A|A
HPDC|The International ACM Symposium on High-Performance Parallel and Distributed Computing||conf/hpdc|A|A
SoCC|ACM Symposium on Cloud Computing||conf/cloud|B|
SPAA|ACM Symposium on Parallelism in Algorithms and Architectures||conf/spaa|B|B
PODC|ACM Symposium on Principles of Distributed Computing||conf/podc|B|A*
FPGA|ACM/SIGDA International Symposium on Field-Programmable Gate Arrays||conf/fpga|B|A
CGO|The International Symposium on Code Generation and Optimization||conf/cgo|B|A
DATE|Design, Automation & Test in Europe||conf/date|B|A
Hot Chips|Hot Chips: A Symposium on High Performance Chips|HOT CHIPS|conf/hotchips|B|C
CLUSTER|IEEE International Conference on Cluster Computing||conf/cluster|B|C
ICCD|International Conference on Computer Design||conf/iccd|B|C
ICCAD|International Conference on Computer-Aided Design||conf/iccad|B|A
ICDCS|IEEE International Conference on Distributed Computing Systems||conf/icdcs|B|A
CODES+ISSS|International Conference on Hardware/Software Co-design and System Synthesis||conf/codes,conf/codesisss|B|
HiPEAC|International Conference on High Performance and Embedded Architectures and Compilers||conf/hipeac|B|
SIGMETRICS|International Conference on Measurement and Modeling of Computer Systems|Proceedings of the ACM on Measurement and Analysis of Computing Systems|conf/sigmetrics|B|A*
PACT|International Conference on Parallel Architectures and Compilation Techniques||conf/IEEEpact|B|B
ICPP|International Conference on Parallel Processing||conf/icpp|B|B
ICS|International Conference on Supercomputing||conf/ics|B|A
VEE|International Conference on Virtual Execution Environments||conf/vee|B|B
IPDPS|IEEE International Parallel & Distributed Processing Symposium||conf/ipps|B|A
Performance|International Symposium on Computer Performance, Modeling, Measurements and Evaluation||conf/performance|B|
ITC|International Test Conference||conf/itc|B|A
LISA|Large Installation System Administration Conference||conf/lisa|B|
MSST|Mass Storage Systems and Technologies||conf/mss|B|
RTAS|IEEE Real-Time and Embedded Technology and Applications Symposium||conf/rtas|B|A
Euro-Par|European Conference on Parallel and Distributed Computing||conf/europar|B|B
ISCAS|IEEE International Symposium on Circuits and Systems||conf/iscas|B|C
CF|ACM International Conference on Computing Frontiers||conf/cf|C|
SYSTOR|ACM International Systems and Storage Conference||conf/systor|C|
NOCS|ACM/IEEE International Symposium on Networks-on-Chip||conf/nocs|C|
ASAP|IEEE International Conference on Application-Specific Systems, Architectures, and Processors||conf/asap|C|
ASP-DAC|Asia and South Pacific Design Automation Conference||conf/aspdac|C|B
ETS|IEEE European Test Symposium||conf/ets|C|B
FPL|International Conference on Field-Programmable Logic and Applications||conf/fpl|C|B
FCCM|IEEE Symposium on Field-Programmable Custom Computing Machines||conf/fccm|C|B
GLSVLSI|Great Lakes Symposium on VLSI||conf/glvlsi|C|
ATS|IEEE Asian Test Symposium||conf/ats|C|
HPCC|IEEE International Conference on High Performance Computing and Communications||conf/hpcc|C|C
HiPC|IEEE International Conference on High Performance Computing, Data and Analytics||conf/hipc|C|
MASCOTS|International Symposium on Modeling, Analysis, and Simulation of Computer and Telecommunication Systems||conf/mascots|C|B
ISPA|IEEE International Symposium on Parallel and Distributed Processing with Applications||conf/ispa|C|C
CCGRID|IEEE/ACM International Symposium on Cluster, Cloud and Grid Computing||conf/ccgrid|C|B
NPC|IFIP International Conference on Network and Parallel Computing||conf/npc|C|C
ICA3PP|International Conference on Algorithms and Architectures for Parallel Processing||conf/ica3pp|C|C
CASES|International Conference on Compilers, Architectures, and Synthesis for Embedded Systems||conf/cases|C|
FPT|International Conference on Field-Programmable Technology||conf/fpt|C|
ICPADS|International Conference on Parallel and Distributed Systems||conf/icpads|C|B
ISLPED|International Symposium on Low Power Electronics and Design||conf/islped|C|A
ISPD|International Symposium on Physical Design||conf/ispd|C|
HOTI|IEEE Symposium on High-Performance Interconnects||conf/hoti|C|
VTS|IEEE VLSI Test Symposium||conf/vts|C|
ITC-Asia|International Test Conference in Asia||conf/itc-asia|C|
SEC|ACM/IEEE Symposium on Edge Computing||conf/ieeesec|C|
NAS|International Conference on Networking, Architecture and Storages||conf/nas|C|
HotStorage|HotStorage||conf/hotstorage|C|
APPT|International Symposium on Advanced Parallel Processing Technology||conf/appt|C|
JSAC|IEEE Journal on Selected Areas in Communications||journals/jsac|A|
TMC|IEEE Transactions on Mobile Computing||journals/tmc|A|
TON|IEEE Transactions on Networking||journals/ton|A|
TOIT|ACM Transactions on Internet Technology||journals/toit|B|
TOMM|ACM Transactions on Multimedia Computing, Communications and Applications||journals/tomccap|B|
TOSN|ACM Transactions on Sensor Networks||journals/tosn|B|
ComNet|Computer Networks|CN|journals/cn|B|
TCOM|IEEE Transactions on Communications||journals/tcom|B|
TWC|IEEE Transactions on Wireless Communications||journals/twc|B|
Ad Hoc Netw.|Ad hoc Networks||journals/adhoc|C|
ComCom|Computer Communications|CC|journals/comcom|C|
TNSM|IEEE Transactions on Network and Service Management||journals/tnsm|C|
IET Commun.|IET Communications||journals/iet-com|C|
JNCA|Journal of Network and Computer Applications||journals/jnca|C|
MONET|Mobile Networks and Applications||journals/monet|C|
Networks|Networks||journals/networks|C|
PPNA|Peer-to-Peer Networking and Applications||journals/ppna|C|
WCMC|Wireless Communications and Mobile Computing||journals/wicomm|C|
WINET|Wireless Networks||journals/winet|C|
IoT-J|IEEE Internet of Things Journal|IOT|journals/iotj|C|
TIOT|ACM Transactions on Internet of Things||journals/tiot|C|
SIGCOMM|ACM International Conference on Applications, Technologies, Architectures, and Protocols for Computer Communication|ACM Special Interest Group on Data Communication|conf/sigcomm|A|A*
MobiCom|ACM International Conference on Mobile Computing and Networking||conf/mobicom|A|A*
INFOCOM|IEEE International Conference on Computer Communications||conf/infocom|A|A*
NSDI|Symposium on Network System Design and Implementation|USENIX Symposium on Networked Systems Design and Implementation|conf/nsdi|A|
SenSys|ACM Conference on Embedded Networked Sensor Systems||conf/sensys|B|A*
CoNEXT|ACM International Conference on Emerging Networking Experiments and Technologies|Proceedings of the ACM on Networking|conf/conext|B|A
SECON|IEEE International Conference on Sensing, Communication, and Networking||conf/secon|B|B
IPSN|International Conference on Information Processing in Sensor Networks||conf/ipsn|B|A*
MobiSys|ACM International Conference on Mobile Systems, Applications, and Services||conf/mobisys|B|A
ICNP|IEEE International Conference on Network Protocols||conf/icnp|B|B
MobiHoc|International Symposium on Theory, Algorithmic Foundations, and Protocol Design for Mobile Networks and Mobile Computing||conf/mobihoc|B|B
NOSSDAV|International Workshop on Network and Operating System Support for Digital Audio and Video||conf/nossdav|B|B
IWQoS|IEEE/ACM International Workshop on Quality of Service||conf/iwqos|B|B
IMC|ACM Internet Measurement Conference||conf/imc|B|A
ANCS|ACM/IEEE Symposium on Architectures for Networking and Communication Systems||conf/ancs|C|
APNOMS|Asia-Pacific Network Operations and Management Symposium||conf/apnoms|C|C
FORTE|International Conference on Formal Techniques for Distributed Objects, Components, and Systems||conf/forte|C|C
LCN|IEEE Conference on Local Computer Networks||conf/lcn|C|B
GLOBECOM|IEEE Global Communications Conference||conf/globecom|C|B
ICC|IEEE International Conference on Communications||conf/icc|C|
ICCCN|IEEE International Conference on Computer Communications and Networks||conf/icccn|C|B
MASS|IEEE International Conference on Mobile Adhoc and Sensor Systems||conf/mass|C|B
P2P|IEEE International Conference on P2P Computing||conf/p2p|C|
IPCCC|IEEE International Performance Computing and Communications Conference||conf/ipccc|C|C
WoWMoM|IEEE International Symposium on a World of Wireless, Mobile and Multimedia Networks||conf/wowmom|C|C
ISCC|IEEE Symposium on Computers and Communications||conf/iscc|C|C
WCNC|IEEE Wireless Communications and Networking Conference||conf/wcnc|C|B
Networking|IFIP International Conferences on Networking||conf/networking|C|B
IM|IFIP/IEEE International Symposium on Integrated Network Management||conf/im|C|B
MSN|International Conference on Mobility, Sensing and Networking||conf/msn|C|
MSWiM|International Conference on Modeling, Analysis and Simulation of Wireless and Mobile Systems||conf/mswim|C|A
WASA|The International Conference on Wireless Artificial Intelligent Computing Systems and Applications||conf/wasa|C|
HotNets|ACM The Workshop on Hot Topics in Networks||conf/hotnets|C|
APNet|Asia-Pacific Workshop on Networking||conf/apnet|C|
TDSC|IEEE Transactions on Dependable and Secure Computing||journals/tdsc|A|
TIFS|IEEE Transactions on Information Forensics and Security||journals/tifs|A|
JoC|Journal of Cryptology||journals/joc|A|
TOPS|ACM Transactions on Privacy and Security||journals/tissec|B|
Comput. Secur.|Computers & Security||journals/compsec|B|
Des. Codes Cryptogr.|Designs, Codes and Cryptography||journals/dcc|B|
JCS|Journal of Computer Security||journals/jcs|B|
Cybersecurity|Cybersecurity||journals/cybersec|B|
CLSR|Computer Law & Security Review||journals/clsr|C|
EURASIP JIS|EURASIP Journal on Information Security||journals/ejisec|C|
IET Inf. Secur.|IET Information Security||journals/iet-ifs|C|
IMCS|Information and Computer Security||journals/imcs|C|
IJICS|International Journal of Information and Computer Security||journals/ijics|C|
IJISP|International Journal of Information Security and Privacy||journals/ijisp|C|
JISA|Journal of Information Security and Applications||journals/istr|C|
SCN|Security and Communication Networks||journals/scn|C|
HCC|High-Confidence Computing||journals/hcc|C|
CCS|ACM Conference on Computer and Communications Security|ACM CCS|conf/ccs|A|A*
EUROCRYPT|International Conference on the Theory and Applications of Cryptographic Techniques||conf/eurocrypt|A|A*
S&P|IEEE Symposium on Security and Privacy|SP;IEEE Symposium on Security and Privacy|conf/sp|A|A*
CRYPTO|International Cryptology Conference||conf/crypto|A|A*
USENIX Security|USENIX Security Symposium|USENIX Security Symposium|conf/uss|A|A*
NDSS|Network and Distributed System Security Symposium||conf/ndss|A|A*
ACSAC|Annual Computer Security Applications Conference||conf/acsac|B|A
ASIACRYPT|Annual International Conference on the Theory and Application of Cryptology and Information Security||conf/asiacrypt|B|A
ESORICS|European Symposium on Research in Computer Security||conf/esorics|B|A
FSE|Fast Software Encryption|ESEC/FSE;Proceedings of the ACM on Software Engineering|conf/fse|B|B
CSF|IEEE Computer Security Foundations Workshop|CSFW|conf/csfw|B|A
SRDS|IEEE International Symposium on Reliable Distributed Systems||conf/srds|B|B
CHES|International Conference on Cryptographic Hardware and Embedded Systems||conf/ches|B|A
DSN|International Conference on Dependable Systems and Networks||conf/dsn|B|A
RAID|International Symposium on Recent Advances in Intrusion Detection||conf/raid|B|A
PKC|International Workshop on Practice and Theory in Public Key Cryptography||conf/pkc|B|B
TCC|Theory of Cryptography Conference||conf/tcc|B|B
WiSec|ACM Conference on Security and Privacy in Wireless and Mobile Networks|ACM_WiSec|conf/wisec|C|B
SACMAT|ACM Symposium on Access Control Models and Technologies||conf/sacmat|C|C
DRM|ACM Workshop on Digital Rights Management||conf/drm|C|
IH&MMSec|ACM Workshop on Information Hiding and Multimedia Security||conf/ih|C|C
ACNS|Applied Cryptography and Network Security||conf/acns|C|B
AsiaCCS|Asia Conference on Computer and Communications Security||conf/asiaccs|C|A
ACISP|Australasia Conference on Information Security and Privacy||conf/acisp|C|
CT-RSA|The Cryptographer's Track at RSA Conference||conf/ctrsa|C|B
DIMVA|Conference on Detection of Intrusions and Malware & Vulnerability Assessment||conf/dimva|C|B
DFRWS|Digital Forensic Research Workshop||conf/dfrws|C|
FC|Financial Cryptography and Data Security||conf/fc|C|A
TrustCom|IEEE International Conference on Trust,Security and Privacy in Computing and Communications||conf/trustcom|C|B
SEC|IFIP International Information Security Conference||conf/sec|C|
IFIP WG 11.9|IFIP WG 11.9 International Conference on Digital Forensics||conf/ifip11-9|C|
ISC|Information Security Conference||conf/isw|C|C
ICDF2C|International Conference on Digital Forensics & Cyber Crime||conf/icdf2c|C|
ICICS|International Conference on Information and Communications Security||conf/icics|C|C
SecureComm|International Conference on Security and Privacy in Communication Networks||conf/securecomm|C|C
NSPW|New Security Paradigms Workshop||conf/nspw|C|C
PAM|Passive and Active Measurement Conference||conf/pam|C|B
PETS|Privacy Enhancing Technologies Symposium||conf/pet|C|A
PoPETs|Proceedings on Privacy Enhancing Technologies||journals/popets|C|
SAC|Selected Areas in Cryptography||conf/sacrypt|C|B
SOUPS|Symposium On Usable Privacy and Security||conf/soups|C|A
HotSec|USENIX Workshop on Hot Topics in Security||conf/uss|C|
EuroS&P|IEEE European Symposium on Security and Privacy||conf/eurosp|C|A
Inscrypt|International Conference on Information Security and Cryptology||conf/icisc,conf/cisc|C|
CODASPY|Conference on Data and Application Security and Privacy||conf/codaspy|C|
BlockSys|International Conference on Blockchain, Artificial Intelligence, and Trustworthy Systems||conf/blocksys|C|
CSCloud|International Conference on Cyber Security and Cloud Computing||conf/cscloud|C|
TOPLAS|ACM Transactions on Programming Languages and Systems||journals/toplas|A|
TOSEM|ACM Transactions on Software Engineering and Methodology||journals/tosem|A|
TSE|IEEE Transactions on Software Engineering||journals/tse|A|
TSC|IEEE Transactions on Services Computing||journals/tsc|A|
ASE|Automated Software Engineering||journals/ase|B|
EMSE|Empirical Software Engineering|ESE|journals/ese|B|
IET Softw.|IET Software|IETS|journals/iee,journals/iet-sen|B|
IST|Information and Software Technology||journals/infsof|B|
JFP|Journal of Functional Programming||journals/jfp|B|
JSEP|Journal of Software: Evolution and Process||journals/smr|B|
JSS|Journal of Systems and Software||journals/jss|B|
RE|Requirements Engineering||journals/re|B|
SCP|Science of Computer Programming||journals/scp|B|
SoSyM|Software and Systems Modeling||journals/sosym|B|
STVR|Software Testing, Verification and Reliability||journals/stvr|B|
SPE|Software: Practice and Experience||journals/spe|B|
CL|Computer Languages, Systems and Structures||journals/cl|C|
IJSEKE|International Journal of Software Engineering and Knowledge Engineering||journals/ijseke|C|
STTT|International Journal of Software Tools for Technology Transfer||journals/sttt|C|
JLAMP|Journal of Logical and Algebraic Methods in Programming||journals/jlap|C|
JWE|Journal of Web Engineering||journals/jwe|C|
SOCA|Service Oriented Computing and Applications||journals/soca|C|
SQJ|Software Quality Journal||journals/sqj|C|
TPLP|Theory and Practice of Logic Programming||journals/tplp|C|
PACM PL|Proceedings of the ACM on Programming Languages||journals/pacmpl|C|
PLDI|ACM SIGPLAN Conference on Programming Language Design and Implementation||conf/pldi|A|A*
POPL|ACM SIGPLAN-SIGACT Symposium on Principles of Programming Languages||conf/popl|A|A*
FSE|ACM International Conference on the Foundations of Software Engineering||conf/sigsoft|A|A*
SOSP|ACM Symposium on Operating Systems Principles||conf/sosp|A|A*
OOPSLA|Conference on Object-Oriented Programming Systems, Languages,and Applications||conf/oopsla|A|A
ASE|International Conference on Automated Software Engineering||conf/kbse|A|A*
ICSE|International Conference on Software Engineering||conf/icse|A|A*
ISSTA|International Symposium on Software Testing and Analysis||conf/issta|A|A
OSDI|USENIX Symposium on Operating Systems Design and Implementation||conf/osdi|A|A*
FM|International Symposium on Formal Methods||conf/fm|A|B
ECOOP|European Conference on Object-Oriented Programming||conf/ecoop|B|A
ETAPS|European Joint Conferences on Theory and Practice of Software||conf/etaps|B|
ICPC|IEEE International Conference on Program Comprehension||conf/iwpc|B|A
RE|IEEE International Requirements Engineering Conference||conf/re|B|A
CAiSE|International Conference on Advanced Information Systems Engineering||conf/caise|B|A
ICFP|International Conference on Function Programming||conf/icfp|B|A
LCTES|ACM SIGPLAN/SIGBED International Conference on Languages, Compilers and Tools for Embedded Systems||conf/lctrts|B|B
MODELS|ACM/IEEE International Conference on Model Driven Engineering Languages and Systems|MoDELS|conf/models|B|A
CP|International Conference on Principles and Practice of Constraint Programming||conf/cp|B|A
ICSOC|International Conference on Service Oriented Computing||conf/icsoc|B|A
SANER|International Conference on Software Analysis, Evolution, and Reengineering||conf/wcre|B|A
ICSME|International Conference on Software Maintenance and Evolution||conf/icsm|B|A
VMCAI|International Conference on Verification, Model Checking and Abstract Interpretation||conf/vmcai|B|B
ICWS|IEEE International Conference on Web Services||conf/icws|B|A
Middleware|International Middleware Conference||conf/middleware|B|A
SAS|International Static Analysis Symposium||conf/sas|B|B
ESEM|International Symposium on Empirical Software Engineering and Measurement||conf/esem|B|A
ISSRE|International Symposium on Software Reliability Engineering||conf/issre|B|A
HotOS|USENIX Workshop on Hot Topics in Operating Systems||conf/hotos|B|A
CC|International Conference on Compiler Construction||conf/cc|B|B
PEPM|ACM SIGPLAN Workshop on Partial Evaluation and Program Manipulation||conf/pepm|C|C
PASTE|ACMSIGPLAN-SIGSOFT Workshop on Program Analysis for Software Tools and Engineering||conf/paste|C|
APLAS|Asian Symposium on Programming Languages and Systems||conf/aplas|C|B
APSEC|Asia-Pacific Software Engineering Conference||conf/apsec|C|C
EASE|International Conference on Evaluation and Assessment in Software Engineering||conf/ease|C|A
ICECCS|IEEE International Conference on Engineering of Complex Computer Systems||conf/iceccs|C|B
ICST|IEEE International Conference on Software Testing, Verification and Validation||conf/icst|C|A
ISPASS|IEEE International Symposium on Performance Analysis of Systems and Software||conf/ispass|C|B
SCAM|IEEE International Working Conference on Source Code Analysis and Manipulation||conf/scam|C|C
COMPSAC|International Computer Software and Applications Conference||conf/compsac|C|B
ICFEM|International Conference on Formal Engineering Methods||conf/icfem|C|C
SSE|IEEE International Conference on Software Services Engineering||conf/IEEEscc|C|B
ICSSP|International Conference on Software and System Process||conf/ispw|C|B
SEKE|International Conference on Software Engineering and Knowledge Engineering||conf/seke|C|C
QRS|International Conference on Software Quality, Reliability and Security||conf/qrs|C|C
ICSR|International Conference on Software Reuse||conf/icsr|C|B
ICWE|International Conference on Web Engineering||conf/icwe|C|B
SPIN|International SPIN Workshop on Model Checking of Software||conf/spin|C|
ATVA|International Symposium on Automated Technology for Verification and Analysis||conf/atva|C|B
LOPSTR|International Symposium on Logic-based Program Synthesis and Transformation||conf/lopstr|C|C
TASE|Theoretical Aspects of Software Engineering Conference||conf/tase|C|
MSR|Mining Software Repositories||conf/msr|C|A
REFSQ|Requirements Engineering: Foundation for Software Quality||conf/refsq|C|B
ICSA|Working IEEE/IFIP Conference on Software Architecture|WICSA|conf/wicsa|C|A
Internetware|Asia-Pacific Symposium on Internetware||conf/internetware|C|
RV|International Conference on Runtime Verification||conf/rv|C|B
MEMOCODE|International Conference on Formal Methods and Models for Co-Design||conf/memocode|C|C
TODS|ACM Transactions on Database Systems||journals/tods|A|
TOIS|ACM Transactions on Information Systems||journals/tois|A|
TKDE|IEEE Transactions on Knowledge and Data Engineering||journals/tkde|A|
VLDBJ|The VLDB Journal||journals/vldb|A|
TKDD|ACM Transactions on Knowledge Discovery from Data||journals/tkdd|B|
TWEB|ACM Transactions on the Web||journals/tweb|B|
AEI|Advanced Engineering Informatics||journals/aei|B|
DKE|Data & Knowledge Engineering||journals/dke|B|
DMKD|Data Mining and Knowledge Discovery||journals/datamine|B|
EJIS|European Journal of Information Systems||journals/ejis|B|
GeoInformatica|GeoInformatica||journals/geoinformatica|B|
IPM|Information Processing and Management||journals/ipm|B|
Inf. Sci.|Information Sciences||journals/isci|B|
Inf. Syst.|Information Systems|IS|journals/is|B|
JASIST|Journal of the Association for Information Science and Technology||journals/jasis|B|
JWS|Journal of Web Semantics||journals/ws|B|
KAIS|Knowledge and Information Systems||journals/kais|B|
DSE|Data Science and Engineering||journals/dase|B|
DPD|Distributed and Parallel Databases||journals/dpd|C|
I&M|Information & Management||journals/iam|C|
IPL|Information Processing Letters||journals/ipl|C|
Discov. Comput.|Discover Computing||journals/ir|C|
IJCIS|International Journal of Cooperative Information Systems||journals/ijcis|C|
IJGIS|International Journal of Geographical Information Science||journals/gis|C|
IJIS|International Journal of Intelligent Systems||journals/ijis|C|
IJKM|International Journal of Knowledge Management||journals/ijkm|C|
IJSWIS|International Journal on Semantic Web and Information Systems||journals/ijswis|C|
JCIS|Journal of Computer Information Systems||journals/jcis|C|
JDM|Journal of Database Management||journals/jdm|C|
JGITM|Journal of Global Information Technology Management||journals/jgim|C|
JIIS|Journal of Intelligent Information Systems||journals/jiis|C|
JSIS|Journal of Strategic Information Systems||journals/jsis|C|
TIST|ACM Transactions on Intelligent Systems and Technology||journals/tist|C|
TORS|ACM Transactions on Recommender Systems||journals/tors|C|
SIGMOD|ACM SIGMOD International Conference on Management of Data|Proceedings of the ACM on Management of Data|conf/sigmod|A|A*
KDD|ACM SIGKDD Conference on Knowledge Discovery and Data Mining|SIGKDD;Knowledge Discovery and Data Mining|conf/kdd|A|A*
ICDE|IEEE International Conference on Data Engineering||conf/icde|A|A*
SIGIR|International ACM SIGIR Conference on Research and Development in Information Retrieval||conf/sigir|A|A*
VLDB|International Conference on Very Large Data Bases|PVLDB;Proceedings of the VLDB Endowment|conf/vldb,journals/pvldb|A|A*
CIKM|ACM International Conference on Information and Knowledge Management||conf/cikm|B|A
WSDM|ACM International Conference on Web Search and Data Mining||conf/wsdm|B|A
PODS|ACM SIGMOD-SIGACT-SIGAI Symposium on Principles of Database Systems||conf/pods|B|A*
DASFAA|International Conference on Database Systems for Advanced Applications||conf/dasfaa|B|B
ECML-PKDD|European Conference on Machine Learning and Principles and Practice of Knowledge Discovery in Databases||conf/ecml,conf/pkdd|B|A
ISWC|IEEE International Semantic Web Conference||conf/semweb|B|A
ICDM|IEEE International Conference on Data Mining||conf/icdm|B|A*
ICDT|International Conference on Database Theory||conf/icdt|B|A
EDBT|International Conference on Extending Database Technology||conf/edbt|B|B
CIDR|Conference on Innovative Data Systems Research||conf/cidr|B|A
SDM|SIAM International Conference on Data Mining||conf/sdm|B|A
RecSys|ACM Conference on Recommender Systems||conf/recsys|B|A
WISE|Web Information Systems Engineering Conference||conf/wise|B|B
APWeb|Asia Pacific Web Conference||conf/apweb|C|C
DEXA|International Conference on Database and Expert System Applications||conf/dexa|C|C
ECIR|European Conference on Information Retrieval||conf/ecir|C|A
ESWC|Extended Semantic Web Conference||conf/esws|C|B
WebDB|International Workshop on Web and Databases||conf/webdb|C|
ER|International Conference on Conceptual Modeling||conf/er|C|A
MDM|International Conference on Mobile Data Management||conf/mdm|C|B
SSDBM|International Conference on Scientific and Statistical Database Management||conf/ssdbm|C|B
WAIM|International Conference on Web Age Information Management||conf/waim|C|
SSTD|International Symposium on Spatial and Temporal Databases||conf/ssd|C|B
PAKDD|Pacific-Asia Conference on Knowledge Discovery and Data Mining||conf/pakdd|C|B
ADMA|International Conference on Advanced Data Mining and Applications||conf/adma|C|C
WISA|Web Information Systems and Applications||conf/wisa|C|
TIT|IEEE Transactions on Information Theory||journals/tit|A|
Inf. Comput.|Information and Computation|IANDC|journals/iandc|A|
SICOMP|SIAM Journal on Computing||journals/siamcomp|A|
TALG|ACM Transactions on Algorithms||journals/talg|B|
TOCL|ACM Transactions on Computational Logic||journals/tocl|B|
TOMS|ACM Transactions on Mathematical Software||journals/toms|B|
Algorithmica|Algorithmica||journals/algorithmica|B|
Comput. Complex.|Computational Complexity|CC|journals/cc|B|
FAC|Formal Aspects of Computing||journals/fac|B|
FMSD|Formal Methods in System Design||journals/fmsd|B|
IJOC|INFORMS Journal on Computing|INFORMS|journals/informs|B|
JCSS|Journal of Computer and System Sciences||journals/jcss|B|
JGO|Journal of Global Optimization||journals/jgo|B|
JSC|Journal of Symbolic Computation||journals/jsc|B|
MSCS|Mathematical Structures in Computer Science||journals/mscs|B|
TCS|Theoretical Computer Science||journals/tcs|B|
ACTA|Acta Informatica||journals/acta|C|
APAL|Annals of Pure and Applied Logic||journals/apal|C|
DAM|Discrete Applied Mathematics||journals/dam|C|
FUIN|Fundamenta Informaticae||journals/fuin|C|
JCOMPLEXITY|Journal of Complexity||journals/jc|C|
LOGCOM|Journal of Logic and Computation||journals/logcom|C|
JSL|Journal of Symbolic Logic||journals/jsyml|C|
LMCS|Logical Methods in Computer Science||journals/lmcs|C|
SIDMA|SIAM Journal on Discrete Mathematics||journals/siamdm|C|
Theory Comput. Syst.|Theory of Computing Systems||journals/mst|C|
TQC|ACM Transactions in Quantum Computing||journals/tqc|C|
STOC|ACM Symposium on the Theory of Computing||conf/stoc|A|A*
SODA|ACM-SIAM Symposium on Discrete Algorithms||conf/soda|A|A*
CAV|International Conference on Computer Aided Verification||conf/cav|A|A*
FOCS|IEEE Annual Symposium on Foundations of Computer Science||conf/focs|A|A*
LICS|ACM/IEEE Symposium on Logic in Computer Science||conf/lics|A|A*
SoCG|International Symposium on Computational Geometry||conf/compgeom|B|A*
ESA|European Symposium on Algorithms||conf/esa|B|A
CCC|Conference on Computational Complexity||conf/coco|B|A
ICALP|International Colloquium on Automata, Languages and Programming||conf/icalp|B|A*
CADE|Conference on Automated Deduction||conf/cade|B|A
CONCUR|International Conference on Concurrency Theory||conf/concur|B|B
HSCC|International Conference on Hybrid Systems: Computation and Control||conf/hybrid|B|
SAT|International Conference on Theory and Applications of Satisfiability Testing||conf/sat|B|A
COCOON|International Computing and Combinatorics Conference||conf/cocoon|B|
FMCAD|Formal Methods in Computer-Aided Design||conf/fmcad|B|B
CSL|Computer Science Logic||conf/csl|C|B
FSTTCS|Foundations of Software Technology and Theoretical Computer Science||conf/fsttcs|C|
DSAA|IEEE International Conference on Data Science and Advanced Analytics||conf/dsaa|C|B
ICTAC|International Colloquium on Theoretical Aspects of Computing||conf/ictac|C|C
IPCO|International Conference on Integer Programming and Combinatorial Optimization||conf/ipco|C|B
FSCD|International Conference on Formal Structures for Computation and Deduction||conf/rta|C|B
ISAAC|International Symposium on Algorithms and Computation||conf/isaac|C|B
MFCS|Mathematical Foundations of Computer Science||conf/mfcs|C|B
STACS|Symposium on Theoretical Aspects of Computer Science||conf/stacs|C|A
SETTA|International Symposium on Software Engineering: Theories, Tools, and Applications||conf/setta|C|
TOG|ACM Transactions on Graphics||journals/tog|A|
TIP|IEEE Transactions on Image Processing||journals/tip|A|
TVCG|IEEE Transactions on Visualization and Computer Graphics||journals/tvcg|A|
TMM|IEEE Transactions on Multimedia||journals/tmm|A|
CAGD|Computer Aided Geometric Design||journals/cagd|B|
CGF|Computer Graphics Forum||journals/cgf|B|
CAD|Computer-Aided Design||journals/cad|B|
TCSVT|IEEE Transactions on Circuits and Systems for Video Technology||journals/tcsv|B|
SIIMS|SIAM Journal on Imaging Sciences||journals/siamis|B|
Speech Commun.|Speech Communication|SPEECH|journals/speech|B|
CVMJ|Computational Visual Media||journals/cvm|B|
CGTA|Computational Geometry: Theory and Applications||journals/comgeo|C|
CAVW|Computer animation & virtual worlds||journals/jvca|C|
C&G|Computers & Graphics||journals/cg|C|
DCG|Discrete & Computational Geometry||journals/dcg|C|
SPL|IEEE Signal Processing Letters||journals/spl|C|
IET-IPR|IET Image Processing||journals/iet-ipr|C|
JVCIR|Journal of Visual Communication and Image Representation||journals/jvcir|C|
MS|Multimedia Systems||journals/mms|C|
MTA|Multimedia Tools and Applications||journals/mta|C|
SIGPRO|Signal Processing||journals/sigpro|C|
SPIC|Signal Processing: Image Communication||journals/spic|C|
TVC|The Visual Computer||journals/vc|C|
VI|Visual Informatics||journals/vi|C|
VRIH|Virtual Reality & Intelligent Hardware||journals/vrih|C|
GMOD|Graphical Models||journals/cvgip|C|
MM|ACM International Conference on Multimedia|ACM MM;ACM Multimedia;ACM International Conference on Multimedia|conf/mm|A|A*
SIGGRAPH|ACM Special Interest Group on Computer Graphics||conf/siggraph|A|A*
VR|IEEE Conference on Virtual Reality and 3D User Interfaces||conf/vr|A|A*
VIS|IEEE Visualization Conference|IEEE VIS|conf/visualization|A|A
ICMR|ACM SIGMM International Conference on Multimedia Retrieval||conf/mir|B|B
I3D|ACM SIGGRAPH Symposium on Interactive 3D Graphics and Games||conf/si3d|B|
SCA|ACM SIGGRAPH/Eurographics Symposium on Computer Animation||conf/sca|B|B
DCC|Data Compression Conference||conf/dcc|B|B
Eurographics|Annual Conference of the European Association for Computer Graphics||conf/eurographics|B|B
EuroVis|Eurographics Conference on Visualization||conf/vissym|B|B
SGP|Eurographics Symposium on Geometry Processing||conf/sgp|B|B
EGSR|Eurographics Symposium on Rendering||conf/rt|B|
ICASSP|IEEE International Conference on Acoustics, Speech and Signal Processing||conf/icassp|B|B
ICME|IEEE International Conference on Multimedia & Expo||conf/icmcs|B|A
ISMAR|International Symposium on Mixed and Augmented Reality||conf/ismar|B|A*
PG|Pacific Conference onComputer Graphics and Applications||conf/pg|B|
SPM|Symposium on Solid and Physical Modeling||conf/sma|B|C
Interspeech|Conference of the International Speech Communication Association|INTER-SPEECH|conf/interspeech|B|A
VRST|ACM Symposium on Virtual Reality Software and Technology||conf/vrst|C|B
CASA|International Conference on Computer Animation, Social Agents, and Extended Reality|CASAXR|conf/ca|C|
CGI|Computer Graphics International||conf/cgi|C|C
GMP|Geometric Modeling and Processing||conf/gmp|C|C
PacificVis|IEEE Pacific Visualization Symposium||conf/apvis|C|B
3DV|International Conference on 3D Vision||conf/3dim|C|
CAD/Graphics|International Conference on Computer-Aided Design and Computer Graphics||conf/cadgraphics|C|
ICIP|International Conference on Image Processing||conf/icip|C|B
MMM|International Conference on Multimedia Modeling||conf/mmm|C|B
MMAsia|ACM Multimedia Asia||conf/mmasia|C|C
SMI|Shape Modeling International||conf/smi|C|
CVM|Computational Visual Media||conf/cvm|C|
PRCV|Chinese Conference on Pattern Recognition and Computer Vision||conf/prcv|C|
ICIG|International Conference on Image and Graphics||conf/icig|C|
NCMMSC|National Conference on Man-Machine Speech Communication||conf/ncmmsc|C|
ASRU|Automatic Speech Recognition and Understanding Workshop||conf/asru|C|C
SLT|Spoken Language Technology||conf/slt|C|
AIJ|Artificial Intelligence|AI|journals/ai|A|
TPAMI|IEEE Transactions on Pattern Analysis and Machine Intelligence||journals/pami|A|
IJCV|International Journal of Computer Vision||journals/ijcv|A|
JMLR|Journal of Machine Learning Research||journals/jmlr|A|
TAP|ACM Transactions on Applied Perception||journals/tap|B|
JAAMAS|Autonomous Agents and Multi-Agent Systems|AAMAS|journals/aamas|B|
Comput. Linguist.|Computational Linguistics||journals/coling|B|
CVIU|Computer Vision and Image Understanding||journals/cviu|B|
DKE|Data and Knowledge Engineering||journals/dke|B|
ECJ|Evolutionary Computation||journals/ec|B|
TAC|IEEE Transactions on Affective Computing||journals/taffco|B|
TASLP|IEEE Transactions on Audio, Speech and Language Processing||journals/taslp|B|
TCYB|IEEE Transactions on Cybernetics||journals/tcyb|B|
TEC|IEEE Transactions on Evolutionary Computation||journals/tec|B|
TFS|IEEE Transactions on Fuzzy Systems||journals/tfs|B|
TNNLS|IEEE Transactions on Neural Networks and learning systems||journals/tnn|B|
IJAR|International Journal of Approximate Reasoning||journals/ijar|B|
JAIR|Journal of Artificial Intelligence Research||journals/jair|B|
JAR|Journal of Automated Reasoning||journals/jar|B|
Mach. Learn.|Machine Learning||journals/ml|B|
Neural Comput.|Neural Computation||journals/neco|B|
Neural Netw.|Neural Networks||journals/nn|B|
Pattern Recognit.|Pattern Recognition|PR|journals/pr|B|
TACL|Transactions of the Association for Computational Linguistics||journals/tacl|B|
TALLIP|ACM Transactions on Asian and Low-Resource Language Information Processing||journals/talip|C|
Appl. Intell.|Applied Intelligence||journals/apin|C|
AIM|Artificial Intelligence in Medicine||journals/artmed|C|
Artif. Life|Artificial Life||journals/alife|C|
Comput. Intell.|Computational Intelligence||journals/ci|C|
Comput. Speech Lang.|Computer Speech & Language||journals/csl|C|
Connect. Sci.|Connection Science||journals/connection|C|
DSS|Decision Support Systems||journals/dss|C|
EAAI|Engineering Applications of Artificial Intelligence||journals/eaai|C|
Expert Syst.|Expert Systems||journals/es|C|
ESWA|Expert Systems with Applications||journals/eswa|C|
FSS|Fuzzy Sets and Systems||journals/fss|C|
TG|IEEE Transactions on Games||journals/tciaig|C|
IET-CVI|IET Computer Vision||journals/iet-cvi|C|
IET Signal Process.|IET Signal Processing||journals/iet-spr|C|
IVC|Image and Vision Computing||journals/ivc|C|
IDA|Intelligent Data Analysis||journals/ida|C|
IJCIA|International Journal of Computational Intelligence and Applications||journals/ijcia|C|
IJNS|International Journal of Neural Systems||journals/ijns|C|
IJPRAI|International Journal of Pattern Recognition and Artificial Intelligence||journals/ijprai|C|
IJUFKS|International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems||journals/ijufks|C|
IJDAR|International Journal on Document Analysis and Recognition||journals/ijdar|C|
JETAI|Journal of Experimental and Theoretical Artificial Intelligence||journals/jetai|C|
KBS|Knowledge-Based Systems||journals/kbs|C|
Mach. Transl.|Machine Translation||journals/mt|C|
MVA|Machine Vision and Applications||journals/mva|C|
Nat. Comput.|Natural Computing||journals/nc|C|
NLE|Natural Language Engineering||journals/nle|C|
NCA|Neural Computing and Applications||journals/nca|C|
NPL|Neural Processing Letters||journals/npl|C|
Neurocomputing|Neurocomputing||journals/ijon|C|
PAA|Pattern Analysis and Applications||journals/paa|C|
PRL|Pattern Recognition Letters||journals/prl|C|
Soft Comput.|Soft Computing||journals/soco|C|
WI|Web Intelligence||journals/wias|C|
TIIS|ACM Transactions on Interactive Intelligent Systems||journals/tiis|C|
TELO|ACM Transactions on Evolutionary Learning and Optimization||journals/telo|C|
AAAI|AAAI Conference on Artificial Intelligence||conf/aaai|A|A*
NeurIPS|Conference on Neural Information Processing Systems|NIPS|conf/nips|A|A*
ACL|Annual Meeting of the Association for Computational Linguistics||conf/acl|A|A*
CVPR|IEEE/CVF Computer Vision and Pattern Recognition Conference||conf/cvpr|A|A*
ICCV|International Conference on Computer Vision||conf/iccv|A|A*
ICML|International Conference on Machine Learning||conf/icml|A|A*
ICLR|International Conference on Learning Representations||conf/iclr|A|A*
COLT|Annual Conference on Computational Learning Theory||conf/colt|B|A*
EMNLP|Conference on Empirical Methods in Natural Language Processing|Empirical Methods in Natural Language Processing|conf/emnlp|B|A*
ECAI|European Conference on Artificial Intelligence||conf/ecai|B|A
ECCV|European Conference on Computer Vision||conf/eccv|B|A*
ICRA|IEEE International Conference on Robotics and Automation||conf/icra|B|A*
ICAPS|International Conference on Automated Planning and Scheduling||conf/aips|B|A*
ICCBR|International Conference on Case-Based Reasoning||conf/iccbr|B|C
COLING|International Conference on Computational Linguistics||conf/coling|B|B
KR|International Conference on Principles of Knowledge Representation and Reasoning||conf/kr|B|A*
UAI|International Conference on Uncertainty in Artificial Intelligence||conf/uai|B|A
AAMAS|International Joint Conference on Autonomous Agents and Multi-agent Systems||conf/atal,conf/ifaamas|B|A
PPSN|Parallel Problem Solving from Nature||conf/ppsn|B|A
NAACL|North American Chapter of the Association for Computational Linguistics||conf/naacl|B|A
IJCAI|International Joint Conference on Artificial Intelligence||conf/ijcai|B|A*
AISTATS|International Conference on Artificial Intelligence and Statistics||conf/aistats|C|A
ACCV|Asian Conference on Computer Vision||conf/accv|C|B
ACML|Asian Conference on Machine Learning||conf/acml|C|C
BMVC|British Machine Vision Conference||conf/bmvc|C|A
NLPCC|CCF International Conference on Natural Language Processing and Chinese Computing||conf/nlpcc|C|
CoNLL|Conference on Computational Natural Language Learning||conf/conll|C|B
GECCO|Genetic and Evolutionary Computation Conference||conf/gecco|C|A
ICTAI|IEEE International Conference on Tools with Artificial Intelligence||conf/ictai|C|B
IROS|IEEE/RSJ International Conference on Intelligent Robots and Systems||conf/iros|C|A
ALT|International Conference on Algorithmic Learning Theory||conf/alt|C|B
ICANN|International Conference on Artificial Neural Networks||conf/icann|C|C
FG|International Conference on Automatic Face and Gesture Recognition||conf/fgr|C|B
ICDAR|International Conference on Document Analysis and Recognition||conf/icdar|C|A
ILP|International Conference on Inductive Logic Programming||conf/ilp|C|B
KSEM|International conference on Knowledge Science,Engineering and Management||conf/ksem|C|C
ICONIP|International Conference on Neural Information Processing||conf/iconip|C|B
ICPR|International Conference on Pattern Recognition||conf/icpr|C|B
IJCB|International Joint Conference on Biometrics||conf/icb|C|B
IJCNN|International Joint Conference on Neural Networks||conf/ijcnn|C|B
PRICAI|Pacific Rim International Conference on Artificial Intelligence||conf/pricai|C|B
CEC|Congress on Evolutionary Computation|IEEE CEC|conf/cec|C|B
DAI|International Conference on Distributed Artificial Intelligence||conf/dai2|C|
TOCHI|ACM Transactions on Computer-Human Interaction||journals/tochi|A|
IJHCS|International Journal of Human-Computer Studies||journals/ijmms|A|
CSCW|Computer Supported Cooperative Work||journals/cscw|B|
HCI|Human-Computer Interaction||journals/hhci|B|
THMS|IEEE Transactions on Human-Machine Systems||journals/thms|B|
IWC|Interacting with Computers||journals/iwc|B|
IJHCI|International Journal of Human-Computer Interaction||journals/ijhci|B|
UMUAI|User Modeling and User-Adapted Interaction||journals/umuai|B|
TSMC|IEEE Transactions on Systems, Man, and Cybernetics: Systems||journals/tsmc|B|
CCF TPCI|CCF Transactions on Pervasive Computing and Interaction||journals/ccftpci|B|
BIT|Behaviour & Information Technology||journals/behaviourIT|C|
PUC|Personal and Ubiquitous Computing||journals/puc|C|
PMC|Pervasive and Mobile Computing||journals/percom|C|
PACMHCI|Proceedings of the ACM on Human-Computer Interaction||journals/pacmhci|C|
THRI|ACM Transactions on Human-Robot Interaction||journals/thri|C|
CSCW|ACM Conference On Computer-Supported Cooperative Work And Social Computing||conf/cscw|A|A
CHI|ACM Conference on Human Factors in Computing Systems||conf/chi|A|A*
UbiComp|ACM international joint conference on Pervasive and Ubiquitous Computing||conf/huc|A|
IMWUT|Proceedings of the ACM on Interactive, Mobile, Wearable and Ubiquitous Technologies||journals/imwut|A|
UIST|ACM Symposium on User Interface Software and Technology||conf/uist|A|A*
GROUP|ACM International Conference on Supporting Group Work||conf/group|B|B
IUI|ACM International Conference on Intelligent User Interfaces||conf/iui|B|A
ISS|ACM International Conference on Interactive Tabletops and Surfaces||conf/tabletop|B|
ECSCW|European Conference on Computer Supported Cooperative Work||conf/ecscw|B|B
PerCom|IEEE International Conference on Pervasive Computing and Communications|PERCOM|conf/percom|B|A*
MobileHCI|ACM International Conference on Mobile Human-Computer Interaction||conf/mhci|B|B
ICWSM|The International AAAI Conference on Web and Social Media||conf/icwsm|B|A
DIS|ACM SIGCHI Conference on Designing Interactive Systems||conf/ACMdis|C|A
ICMI|ACM International Conference on Multimodal Interaction||conf/icmi|C|B
ASSETS|International ACM SIGACCESS Conference on Computers and Accessibility||conf/assets|C|A
GI|Graphics Interface||conf/graphicsinterface|C|B
UIC|IEEE International Conference on Ubiquitous Intelligence and Computing||conf/uic|C|C
WHC|IEEE World Haptics Conference||conf/haptics|C|
INTERACT|International Conference on Human-Computer Interaction of International Federation for Information Processing||conf/interact|C|B
IDC|ACM Interaction Design and Children||conf/acmidc|C|B
CollaborateCom|International Conference on Collaborative Computing: Networking, Applications and Worksharing||conf/colcom|C|C
CSCWD|International Conference on Computer Supported Cooperative Work in Design||conf/cscwd|C|C
CoopIS|International Conference on Cooperative Information Systems||conf/coopis|C|B
MobiQuitous|International Conference on Mobile and Ubiquitous Systems: Computing, Networking and Services||conf/mobiquitous|C|C
AVI|International Working Conference on Advanced Visual Interfaces||conf/avi|C|B
GPC|Conference on Green, Pervasive and Cloud Computing||conf/gpc|C|C
ICXR|CCF International Conference on Extended Reality||conf/icxr|C|
JACM|Journal of the ACM||journals/jacm|A|
Proc. IEEE|Proceedings of the IEEE||journals/pieee|A|
SCIS|Science China Information Sciences||journals/chinaf|A|
Bioinformatics|Bioinformatics||journals/bioinformatics|A|
Brief. Bioinform.|Briefings in Bioinformatics||journals/bib|B|
TASAE|IEEE Transactions on Automation Science and Engineering||journals/tase|B|
TGARS|IEEE Transactions on Geoscience and Remote Sensing||journals/tgrs|B|
TITS|IEEE Transactions on Intelligent Transportation Systems||journals/tits|B|
TMI|IEEE Transactions on Medical Imaging||journals/tmi|B|
TR|IEEE Transactions on Robotics||journals/trob|B|
TCBB|IEEE/ACM Transactions on Computational Biology and Bioinformatics||journals/tcbb|B|
JCST|Journal of Computer Science and Technology||journals/jcst|B|
JAMIA|Journal of the American Medical Informatics Association||journals/jamia|B|
PLOS Comput. Biol.|PLOS Computational Biology||journals/ploscb|B|
Comput. J.|The Computer Journal||journals/cj|B|
WWWJ|World Wide Web|WWW|journals/www|B|
FCS|Frontiers of Computer Science||journals/fcsc|B|
BCRA|Blockchain: Research and Applications||journals/bcra|B|
BMC Bioinform.|BMC Bioinformatics||journals/bmcbi|C|
Cybern. Syst.|Cybernetics and Systems||journals/cas|C|
GRSL|IEEE Geoscience and Remote Sensing Letters||journals/lgrs|C|
JBHI|IEEE Journal of Biomedical and Health Informatics||journals/titb|C|
TBD|IEEE Transactions on Big Data||journals/tbd|C|
JBI|Journal of Biomedical Informatics||journals/jbi|C|
MedIA|Medical Image Analysis||journals/mia|C|
TII|IEEE Transactions on Industrial Informatics||journals/tii|C|
TCPS|ACM Transactions on Cyber-Physical Systems||journals/tcps|C|
TOCE|ACM Transactions on Computing Education||journals/jeric|C|
EITEE|ENGINEERING Information Technology & Electronic Engineering||journals/jzusc|C|
TCSS|IEEE Transactions on Computational Social Systems||journals/tcss|C|
IEEE Trans. Reliab.|IEEE Transactions on Reliability||journals/tr|C|
ACM HEALTH|ACM Transactions on Computing for Healthcare|HEALTH|journals/health|C|
ACM DLT|ACM Distributed Ledger Technologies: Research and Practice||journals/distribledger|C|
WWW|The Web Conference|TheWebConf;The Web Conference;The ACM Web Conference|conf/www|A|A*
RTSS|IEEE Real-Time Systems Symposium||conf/rtss|A|A
CogSci|Annual Meeting of the Cognitive Science Society||conf/cogsci|B|B
BIBM|IEEE International Conference on Bioinformatics and Biomedicine||conf/bibm|B|
EMSOFT|International Conference on Embedded Software IEEE/ACM/IFIP||conf/emsoft|B|
ISMB|International conference on Intelligent Systems for Molecular Biology||journals/bioinformatics,conf/ismb|B|A
RECOMB|Annual International Conference on Research in Computational Molecular Biology||conf/recomb|B|B
MICCAI|International Conference on Medical Image Computing and Computer-Assisted Intervention||conf/miccai|B|A
WINE|Conference on Web and Internet Economics||conf/wine|B|
AMIA|American Medical Informatics Association Annual Symposium||conf/amia|C|
APBC|Asia Pacific Bioinformatics Conference||conf/apbc|C|B
BigData|IEEE International Conference on Big Data|IEEE BigData|conf/bigdataconf|C|B
CLOUD|IEEE International Conference on Cloud Computing|IEEE CLOUD|conf/IEEEcloud|C|B
SMC|IEEE International Conference on Systems, Man, and Cybernetics||conf/smc|C|B
COSIT|International Conference on Spatial Information Theory||conf/cosit|C|
ISBRA|International Symposium on Bioinformatics Research and Applications||conf/isbra|C|
SAGT|International Symposium on Algorithmic Game Theory||conf/sagt|C|B
SIGSPATIAL|ACM Special Interest Group on Spatial Information||conf/gis,journals/sigspatial|C|A
ICIC|International Conference on Intelligent Computing||conf/icic|C|
ICSS|International Conference on Service Science||conf/service|C|
AFT|Advances in Financial Technologies||conf/aft|C|B
IJTCS-FAW|International Joint Conference on Theoretical Computer Science - Frontier of Algorithmic Wisdom||conf/faw|C|
HCOMP|AAAI Conference on Human Computation and Crowdsourcing||||B
AIES|AAAI/ACM Conference on AI, Ethics, and Society||||C
SERA|ACIS Conference on Software Engineering Research, Management and Applications||||C
EC|ACM Conference on Economics and Computation||||A*
L@S|ACM Conference on Learning @ Scale||||B
ACE|ACM International Conference on Advances in Computer Entertainment (merged with DIMEA, Digital Interactive Media in Entertainment and Arts, in 2009)||||C
IMX|ACM International Conference on Interactive Media Experiences||||C
IWCMC|ACM International Wireless Communications and Mobile Computing Conference||||B
MMSys|ACM Multimedia Systems Conference||||A
MIG|ACM SIGGRAPH conference on Motion Interaction and Games||||C
CHIIR|ACM SIGIR Conference on Human Information Interaction And Retrieval||||B
PADS|ACM SIGSIM Conference on Principles of Advanced Discrete Simulation (was Parallel and Distributed Simulation)||||B
SIGCSE|ACM Special Interest Group on Computer Science Education Conference||||A
SAP|ACM Symposium on Applied Perception||||B
DocEng|ACM Symposium on Document Engineering||||B
I3DG|ACM-SIGRAPH Interactive 3D Graphics and Games||||B
HRI|ACM/IEEE International Conference on Human-Robot Interaction||||A*
ICPE|ACM/SPEC International Conference on Performance Engineering||||B
AICCSA|ACS/IEEE International Conference on Computer Systems and Applications||||C
ACIVS|Advanced Concepts for Intelligent Vision Systems||||B
AiML|Advances in Modal Logic||||B
WADS|Algorithms and Data Structures Symposium (was Workshop on Algorithms and Data Structures)||||B
ITiCSE|Annual Conference on Innovation and Technology in Computer Science Education||||B
PST|Annual Conference on Privacy, Security and Trust||||C
ISPR|Annual International Workshop on Presence||||C
SIGdial|Annual Meeting of the Special Interest Group on Discourse and Dialog||||B
IV-App|Applications of Information Visualization||||C
NLDB|Applications of Natural Language to Data Bases||||C
ACC|Applied Computing Conference||||C
ArtsIT|ArtsIT, Interactivity & Game Creation (was International Conference on Arts and Technology)||||C
APCC|Asia Pacific Conference on Communications||||C
IES|Asia Pacific Symposium on Intelligent and Evolutionary Systems (was Australia-Japan Joint Workshop on Intelligent and Evolutionary Systems)||||C
APSCC|Asia-Pacific Services Computing Conference||||C
ACIIDS|Asian Conference on Intelligent Information and Database Systems||||B
CAADRIA|Association for Computer-Aided Architectural Design Research in Asia (CAADRIA) annual conference||||C
AST|Automation of Software Test||||C
BSN|Body Sensor Networks||||C
CPP|Certified Programs and Proofs||||B
CTW|Cologne-Twente Workshop on Graphs and Combinatorial Optimization||||C
CPM|Combinatorial Pattern Matching||||B
CiE|Computability in Europe: Logic and Theory of Algorithms||||C
CASC|Computer Algebra in Scientific Computing||||B
CAivDE|Computer Animation, Information Visualisation, and Digital Effects||||C
ISAGA|Conference for the International Simulation and Gaming Association||||C
APORS|Conference of the Association of Asian-Pacific Operational Research Societies||||C
EAMT|Conference of the European Association for Machine Translation||||C
EUSFLAT|Conference of the European Society for Fuzzy Logic and Technologies||||C
XP|Conference on Agile Software Development||||B
CALCO|Conference on Algebra and Coalgebra in Computer Science||||B
AAIM|Conference on Algorithmic Aspects in Information and Management||||C
COCOA|Conference on Combinatorial Optimization and Applications||||C
FedCSIS|CONFERENCE ON COMPUTER SCIENCE AND INTELLIGENCE SYSTEMS||||C
COG|Conference on Games (was Computational Intelligence and Games CIG)||||C
CICM|Conference on Intelligent Computer Mathematics||||C
ITP|Conference on Interactive Theorem Proving (previously TPHOLs, changed in 2009)||||B
CSEET|Conference on Software Engineering Education and Training (previously Conference is Software Engineering Education, CSEE, changed in 1997)||||C
TAMC|Conference on Theory and Applications of Models of Computation||||C
CDVE|Cooperative Design, Visualization, and Engineering||||C
C&C|Creativity and Cognition||||B
SOFSEM|Current Trends in Theory and Practice of Computer Science||||B
DaWaK|Data Warehousing and Knowledge Discovery||||B
DeSE|Developments in eSystems Engineering||||C
DLT|Developments in Language Theory||||C
DAFX|Digital Audio Effects Conference||||C
DIGRA|Digital Games Research Conference||||C
DS|Discovery Science||||B
DNA|DNA Computing and Molecular Programming||||B
DLS|Dynamic Languages Symposium||||C
EDM|Educational Data Mining||||B
EMAS|EMAS (merger of DALT, AOSE and PROMAS)||||B
ETHICOMP|ETHICOMP Conference||||C
EATIS|EURO AMERICAN CONFERENCE ON TELEMATICS AND INFORMATION SYSTEMS||||C
Euro XR|Euro XR International Conference (was Euro VR)||||C
EUroComb|EuroConference on Combinatorics, Graph Theory and Applications||||C
EGPGV|Eurographics Symposium on Parallel Graphics and Visualization||||C
ECRTS|Euromicro Conference on Real-Time Systems||||B
SEAA|Euromicro Conference on Software Engineering and Advanced Applications||||B
DSD|Euromicro Conference Series on Digital System Design||||C
PDP|Euromicro International Conference on Parallel, Distributed and Network Based Processing||||C
EACL|European Association for Computational Linguistics||||A
ECCO|European Chapter on Combinatorial Optimization||||C
ECCB|European Conference on Computational Biology||||C
ECDG|European Conference on Digital Government (was European Conference on e-Government ECEG)||||C
EvoCOP|European Conference on Evolutionary Computation in Combinatorial Optimisation||||B
EUROGP|European Conference on Genetic Programming||||B
ECMFA|European Conference on Modelling Foundations and Applications||||B
EUMAS|European Conference on Multi-Agent Systems||||C
EURO|European Conference on Operations Research||||C
ECSA|European Conference on Software Architecture||||B
ECSQARU|European Conference on Symbolic and Quantitative Approaches to Reasoning with Uncertainty||||C
EC-TEL|European Conference on Technology Enhanced Learning||||B
EuroMPI|European MPI Users' Group Conference||||C
EuroSPI|European SPI||||B
ESANN|European Symposium on Artificial Neural Networks||||B
ESOP|European Symposium on Programming||||A
EuroCG|European Workshop on Computational Geometry||||C
EJC|European-Japanese Conference on Information Modelling and Knowledge Bases||||C
EMMSAD|Exploring Modelling Methods in Systems Analysis and Design||||C
ETRA|Eye Tracking Research and Applications||||B
FQAS|Flexible Query-Answering Systems||||C
FDL|Forum on Specification and Design Languages||||C
FOGA|Foundations of Genetic Algorithms||||A
FOSSACS|Foundations of Software Science and Computational Structures||||B
FIE|Frontiers in Education||||C
FASE|Fundamental Approaches to Software Engineering||||B
GD|Graph Drawing||||A
HASKELL|Haskell Workshop||||C
HCW|Heterogeneity in Computing Workshop||||C
HSI|Human System Interaction||||C
HAI|Human-Agent Interaction||||B
IADIS AC|IADIS International Conference Applied Computing||||C
CIARP|IberoAmerican Congress on Pattern Recognition||||C
BIBE|IEEE Bioinformatics and Bioengineering||||C
SERVICES|IEEE Congress on Services||||B
IEEE CCNC|IEEE Consumer Communications and Networking Conference||||B
EDUCON|IEEE Global Engineering Education Conference||||C
GI|IEEE Global Internet Symposium||||C
IECON|IEEE Industrial Electronics Society||||C
ICALT|IEEE International Conference on Advanced Learning Technologies||||B
AVSS|IEEE International Conference on Advanced Video and Signal Based Surveillance||||B
ICBC|IEEE International Conference on Blockchain and Cryptocurrency||||C
CloudCom|IEEE International Conference on Cloud Computing Technology and Science (International Conference on Cloud Computing pre 2010)||||C
ICCI|IEEE International Conference on Cognitive Informatics||||C
ICCP|IEEE International Conference on Computational Photography||||B
CIT|IEEE International Conference on Computer and Information Technology||||C
CBMI|IEEE International Conference on Content-Based Multimedia Indexing||||C
CIS|IEEE International Conference on Cybernetics and Intelligent Systems||||C
DCOSS|IEEE International Conference on Distributed Computing in Sensor Systems||||B
e-Science|IEEE International Conference on e-Science and Grid Computing||||B
HealthCom|IEEE international conference on ehealth networking applications and services (was International Workshop on Enterprise Networking and Computing in Health Care Industry; changed 2006)||||C
ETFA|IEEE International Conference on Emerging Technologies and Factory Automation||||C
ICFEC|IEEE International Conference on Fog and Edge Computing||||C
FUZZ-IEEE|IEEE International Conference on Fuzzy Systems||||B
ICGSE|IEEE International Conference on Global Software Engineering||||C
INDIN|IEEE International Conference on Industrial Informatics||||C
ISI|IEEE International Conference on Intelligence and Security Informatics||||C
IEEE IS|IEEE International Conference on Intelligent Systems||||C
RO-MAN|IEEE International Conference on Robot and Human Interactive Communication||||B
SmartComp|IEEE International Conference on Smart Computing||||B
VCIP|IEEE International Conference on Visual Communications and Image Processing (was SPIE ... pre 2011)||||C
WiMob|IEEE International Conference on Wireless and Mobile Computing, Networking and Communications||||B
EDOC|IEEE International Enterprise Distributed Object Computing Conference||||B
IGARSS|IEEE International Geoscience and Remote Sensing Symposium||||C
IEEE ADPRL|IEEE International Symposium on Adaptive Dynamic Programming and Reinforcement Learning||||C
IEEE Alife|IEEE International Symposium on Artificial Life||||C
CBMS|IEEE International Symposium on Computer-Based Medical Systems||||B
ISIT|IEEE International Symposium on Information Theory||||B
ISM|IEEE International Symposium on Multimedia||||C
NCA|IEEE International Symposium on Network Computing and Applications||||B
PIMRC|IEEE International Symposium on Personal and Indoor Mobile Radio Conference||||B
RSP|IEEE International Symposium on Rapid System Prototyping (was IEEE Symposium on Rapid Prototyping)||||C
ISORC|IEEE International Symposium on Real-Time Distributed Computing||||C
VISSOFT|IEEE International Working Conference on Software Visualisation||||B
LANMAN|IEEE LAN/MAN Workshop||||C
NOMS|IEEE Network Operations and Management Symposium||||B
Tencon|IEEE Region 10 Conference||||C
SEW|IEEE Software Engineering Workshop||||C
IEEE SIS|IEEE Swarm Intelligence Symposium||||C
CIDM|IEEE Symposium on Computational Intelligence and Data Mining||||C
IEEE CIFEr|IEEE Symposium on Computational Intelligence for Financial Engineering||||C
IEEE CIMSIVP|IEEE Symposium on Computational intelligence for Multimedia Signal and Vision Processing||||C
IEEE CISDA|IEEE Symposium on Computational Intelligence for Security and Defence Applications||||C
CIBCB|IEEE Symposium on Computational Intelligence in Bioinformatics and Computational Biology||||C
IEEE CICA|IEEE Symposium on Computational Intelligence in Control and Automation||||C
IEEE CICS|IEEE Symposium on Computational Intelligence in Cyber Security||||C
ARITH|IEEE Symposium on Computer Arithmetic||||C
VL/HCC|IEEE Symposium on Visual Languages and Human-Centric Computing (was VL)||||B
VTC|IEEE Vehicular Technology Conference||||B
WACV|IEEE Workshop on Applications of Computer Vision||||A
HPSR|IEEE Workshop on High Performance Switching and Routing||||C
ICIS|IEEE/ACIS International Conference on Computer and Information Science||||C
ASONAM|IEEE/ACM International Conference on Advances in Social Networks Analysis and Mining||||B
BDCAT|IEEE/ACM International Conference on Big Data Computing, Applications and Technologies||||C
EUC|IEEE/IFIP International Conference on Embedded and Ubiquitous Computing||||C
VLSI-SOC|IEEE/IFIP International Conference on Very Large Scale Integration of System-on-Chip||||C
WI|IEEE/WIC/ACM International Conference on Web Intelligence (previously joint with Intelligent Agent Technology WI-IAT)||||B
SSSC|IFAC Conference on System Structure and Control||||C
SAFEProcess|IFAC Symposium on Fault Detection, Supervision and Safety of Technical Processes||||C
IFIP SEC|IFIP Information Security & Privacy Conference||||B
DAIS|IFIP International Conference on Distributed Applications and Interoperable Systems||||C
DBSEC|IFIP WG 11.3 Working Conference on Data and Applications Security (also known as DBSEC)||||B
PRO-VE|IFIP Working Conferences on Virtual Enterprises||||C
PEMWN|IFIP/IEEE International Conference on Performance Evaluation and Modeling in Wired and Wireless Networks||||C
IFSA|IFSA World Congress||||C
IMACC|IMA International Conference on Cryptography and Coding||||C
ISC|Industrial Simulation Conference||||C
IIWAS|Information Integration and Web-based Applications and Services||||C
ISPEC|Information Security Practice and Experience Conference||||C
ITW|Information Theory Workshop||||B
InfVis|Information Visualisation Theory and Practice||||C
IVBI|Information Visualization in Biomedical Informatics||||C
InSITE|Informing Science and Information Technology Education||||C
ITCS|Innovations in Theoretical Computer Science||||A
IAAI|Innovative Applications in AI||||C
FMICS|Int. Workshop on Formal Methods for Industrial Critical Systems||||C
IFM|Integrated Formal Methods||||B
IDA|Intelligent Data Analysis||||B
IEEE-IV|Intelligent Vehicles Conference||||B
IVA|Intelligent Virtual Agents||||B
iEMSs|Intenational Environmental Modelling and Software Society||||C
Automotive_UI|International ACM Conference on Automotive User Interfaces and Interactive Vehicular Applications||||B
SIROCCO|International Colloquium on Structural Information and Communication Complexity||||B
ICER|International Computing Education Research Workshop||||A
ABZ|International Conference Abstract State Machines, Alloy, B, TLA, VDM, and Z (Previously International Conference of B and Z Users, ZB, changed in 2008)||||C
HPC Asia|International Conference and Exhibition on High Performance Computing in the Asia-Pacific Region||||C
WALCOM|International Conference and Workshops on Algorithms and Computation||||B
ICFCA|International Conference Formal Concept Analysis Conference||||C
BPM|International Conference in Business Process Management||||A
iLRN|International Conference of the Immersive Learning Research Network||||C
ATC|International Conference on Advanced and Trusted Computing (was International Conference on Autonomic and Trusted Computing)||||C
AINA|International Conference on Advanced Information Networking and Applications (was ICOIN)||||B
ACHI|International Conference on Advances in Computer-Human Interactions||||C
MOMM|International Conference on Advances in Mobile Computing and Multimedia||||C
ACII|International Conference on Affective Computing and Intelligent||||B
ICAART|International Conference on Agents and Artificial Intelligence||||B
CAIN|International Conference on AI Engineering – Software Engineering for AI||||B
CIAC|International Conference on Algorithms and Complexity (was Italian Conference )||||C
EvoApplications|International Conference on Applications of Evolutionary Computation||||B
ICAIL|International Conference on Artificial Intelligence and Law||||C
AIED|International Conference on Artificial Intelligence in Education||||A
AIME|International Conference on Artificial Intelligence in Medicine||||B
EvoMUSART|International Conference on Artificial Intelligence in Music, Sound, Art and Design||||C
EGVE|International Conference on Artificial Reality and Telexistance & Eurographics Symposium on Virtual Environments||||C
ARES|International Conference on Availability, Reliability and Security||||B
Broadnets|International Conference on Broadband Communications, Networks and Systems||||C
CLOSER|International Conference on Cloud Computing and Services Science||||C
IC2E|International Conference on Cloud Engineering||||B
ICCSA|International Conference on Communication Systems and Applications||||C
CISIS|International Conference on Complex, Intelligent and Software Intensive Systems||||C
COMPLEXIS|International Conference on Complexity, Future Information Systems and Risk||||C
CCA|International Conference on Computability and Complexity in Analysis||||C
ICCCI|International Conference on Computational Collective Intelligence||||B
ICCC|International Conference on Computational Creativity||||C
COMMA|International Conference on Computational Models of Argument||||C
ICCSA|International Conference on Computational Science and its Applications||||C
CAIP|International Conference on Computer Analysis of Images and Patterns||||C
SAFECOMP|International Conference on Computer Safety, Reliability and Security||||B
CSEDU|International Conference on Computer Supported Education||||B
ICVS|International Conference on Computer Vision Systems||||C
CHIRA|International Conference on Computer-Human Interaction Research and Applications||||C
ICCHP|International Conference on Computers Helping People with Special Needs||||C
ICCE|International Conference on Computers in Education||||C
ICOCI|International Conference on Computing and Informatics||||C
ICARCV|International Conference on Control, Automation, Robotics and Vision||||C
CoDIT|International Conference on Control, Decision and Information Technologies||||C
CHASE|International Conference on Cooperative and Human Aspects of Software Engineering||||B
Coordination|International Conference on Coordination Models and Languages||||C
CANS|International Conference on Cryptology and Network Security||||B
CW|International Conference on Cyberworlds (was International Symposium on Cyberworlds)||||C
DATA|International Conference on Data Science, Technology and Applications||||C
DASC|International Conference on Dependable, Autonomic and Secure Computing||||C
ICDS|International Conference on Digital Society||||C
DC|International Conference on Dublin Core and Metadata Applications||||C
ICEC|International Conference on Electronic Commerce||||C
RTCSA|International Conference on Embedded and Real Time Computing Systems and Applications||||B
EWSN|International Conference on Embedded Wireless Systems and Networks (wasEuropean Conference on Wireless Sensor Networks)||||B
EANN|International Conference on Engineering Applications of Neural Networks||||C
ICEC|International Conference on Entertainment Computing||||C
ENASE|International Conference on Evaluation of Novel Approaches to Software Engineering||||B
EMO|International Conference on Evolutionary Multi-Criterion Optimization||||C
WFCS|International Conference on Factory Communication Systems||||C
FOIS|International Conference on Formal Ontology in Information Systems||||C
ICFHR|International Conference on Frontiers of Handwriting Recognition||||B
GPCE|International Conference on Generative Programming and Component Engineering||||B
ICGT|International Conference on Graph Transformations||||B
Qshine|International Conference on Heterogeneous Networking for Quality, Reliability, Security and Robustness (was International Conference on Quality of Service in Heterogeneous Wired/Wireless Networks)||||C
HIS|International Conference on Hybrid Intelligent Systems||||C
ICISP|International Conference on Image and Signal Processing||||C
IPAS|International Conference on Image Processing Applications and Systems||||C
CIAA|International Conference on Implementation and Application of Automata||||C
IPIN|International Conference on Indoor Positioning and Indoor Navigation||||C
IEA/AIE|International Conference on Industrial and Engineering Applications of Artificial Intelligence and Expert Systems||||C
IDDM|International Conference on Informatics & Data-Driven Medicine||||C
ICINCO|International Conference on Informatics in Control, Automation and Robotics||||C
ICTD|International Conference on Information and Communication Technologies and Development||||C
ICT4AWE|International Conference on Information and Communication Technologies for Ageing Well and e-Health||||C
ENTER|International Conference on Information and Communication Technologies in Tourism||||C
FUSION|International Conference on Information Fusion||||C
IPMU|International Conference on Information Processing and Management of Uncertainty||||C
SECRYPT|International Conference on Information Security and Cryptography||||C
ICISSP|International Conference on Information Systems Security and Privacy||||C
IV|International Conference on Information Visualisation||||C
I4CS|International Conference on Innovations for Community Services (was Innovative Internet Computer Systems IICS until 2014)||||C
CPAIOR|International Conference on Integration of Artificial Intelligence and Operations Research Techniques in Constraint Programming for Combinatorial Optimization Problems||||B
IDEAL|International Conference on Intelligent Data Engineering and Automated Learning||||C
SoMeT|International Conference on Intelligent Software Methodologies, Tools, and Techniques (was International Conference on Software Methods and Tools)||||C
ISDA|International Conference on Intelligent Systems Designs and Applications||||C
CICLING|International Conference on Intelligent Text Processing and Computational Linguistics||||C
ITS|International Conference on Intelligent Tutoring Systems||||B
ICIDS|International Conference on Interactive Digital Storytelling (2008 merger of 'ICVS International Conference on Virtual Storytelling' and 'TIDSE Technology for Interactive Digital Storytelling')||||C
ICIW|International Conference on Internet and Web Applications and Services||||C
ICICSE|International Conference on Internet Computing in Science and Engineering||||C
ICIMP|International Conference on Internet Monitoring and Protection||||C
IoTBDS|International Conference on Internet of Things, Big Data and Security||||C
EKAW|International Conference on Knowledge Engineering and Knowledge Management||||B
KEOD|International Conference on Knowledge Engineering and Ontology Development||||C
KES|International Conference on Knowledge-Based and Intelligent Information and Engineering Systems||||B
LATA|International Conference on Language and Automata Theory and Applications||||C
LAK|International Conference on Learning Analytics and Knowledge||||A
JURIX|International Conference on Legal Knowledge and Information Systems||||C
ICLP|International Conference on Logic Programming||||B
LPNMR|International Conference on Logic Programming and Non-monotonic Reasoning||||B
ICMLA|International Conference on Machine Learning and Applications||||C
ICMV|International Conference on Machine Vision||||C
MPLR|International Conference on Managed Programming Languages and Runtimes (was ManLang and previously Principles and Practice of Programming in Java: PPPJ)||||C
MEDES|International Conference on Management of Digital EcoSystems||||C
MFPS|International Conference on Mathematical Foundations of Programming Semantics||||B
UBICOMM|International Conference on Mobile Ubiquitous Computing, Systems, Services and Technologies||||C
MEDI|International Conference on Model and Data Engineering||||C
MODELSWARD|International Conference on Model-Driven Engineering and Software Development||||C
ECMS|International Conference on Modelling and Simulation||||C
MDAI|International Conference on Modelling Decisions for Artificial Intelligence||||B
CNSM|International Conference on Network and Service Management (amalgamation of DSOM and related workshops from 2010)||||B
NSS|International Conference on network and System Security||||B
NetSoft|International Conference on Network Softwarization||||B
NeSy|International Conference on Neurosymbolic Learning and Reasoning||||C
ICORES|International Conference on Operations Research and Enterprise Systems||||C
ICOTA|International Conference on Optimization: Techniques And Applications||||C
Pairing|International Conference on Pairing-based Cryptography||||C
PDCAT|International Conference on Parallel and Distributed Computing, Applications and Technologies||||C
ICPRAM|International Conference on Pattern Recognition Applications and Methods||||C
Persuasive|International Conference on Persuasive Technology||||B
PPDP|International Conference on Principles and Practice of Declarative Programming||||C
OPODIS|International Conference on Principles of Distributed Systems||||B
PRIMA|International Conference on Principles of Practice in Multi-Agent Systems (prior to 2009 was Pacific Rim International Workshop on Multi-Agents)||||B
AofA|International Conference on Probabilistic, Combinatorial, and Asymptotic Methods in the Analysis of Algorithms (was Conference on Analysis of Algorithms)||||C
ICPM|International Conference on Process Mining||||B
ProvSec|International Conference on Provable Security||||C
QoMEX|International Conference on Quality of Multimedia Experience||||B
RAMiCS|International Conference on Relational and AlgebraicMethods in Computer Science (was International Conference on Relational Methods in Computer Science RelMiCS)||||C
RCIS|International Conference on Research Challenges in Information Science||||B
RC|International Conference on Reversible Computation||||C
CRiSIS|International Conference on Risks and Security of Internet and Systems||||C
SIN|International Conference on Security of Information and Networks||||C
SETA|International Conference on Sequences and their Applications||||C
SISAP|International Conference on Similarity Search and Applications||||B
SIMULTECH|International Conference on Simulation and Modeling Methodologies, Technologies and Applications||||C
ICOST|International Conference on Smart homes and health Telematics||||C
ICSoft|International Conference on Software and Data Technologies||||C
ICSEA|International Conference on Software Engineering Advances||||C
SEFM|International Conference on Software Engineering and Formal Methods||||B
SNPD|International Conference on Software Engineering, Artificial Intelligence, Networking and Parallel/Distributed Computing||||C
SLE|International Conference on Software Language Engineering||||B
SQM|International Conference on Software Quality Management||||C
ICSEng|International Conference on Systems Engineering||||C
TechDebt|International Conference on Technical Debt||||B
ICTSS|International Conference on Testing Software and Systems||||C
TAP|International Conference on Tests and Proofs||||C
Petri Nets|International Conference on the Application and Theory of Petri Nets and Concurrency||||B
FDG|International Conference on the Foundations of Digital Games||||C
ALIFE|International Conference on the Simulation and Synthesis of Living Systems||||C
JADT|International Conference on the Statistical Analysis of Textual Data||||C
TABLEAUX|International Conference on Theorem Proving with Analytic Tableaux and Related Methods||||B
TPDL|International Conference on Theory and Practice of Digital Libraries (was ECDL until 2010)||||B
TrustBus|International Conference on Trust, Privacy and Security in Digital Business||||B
UC|International Conference on Unconventional Computation and Natural Computation (was International Conference on Unconventional Computation)||||C
UMAP|International Conference on User Modelling, Adaptation, and Personalization (was AH and UM)||||A
VEHITS|International Conference on Vehicle Technology and Intelligent Transport Systems||||C
WEBIST|International Conference on Web Information Systems and Technologies||||C
WINCOM|International Conference on Wireless Networks and Mobile Communications||||C
ICCAM|International Congress on Computational and Applied Mathematics||||C
CD-MAKE|International Cross-Domain Conference for Machine Learning and Knowledge Extraction||||C
IDEAS|International Database Engineering and Applications Symposium||||C
FLINS|International FLINS Conference on Robotics and Artificial Intelligence (was International Fuzzy Logic and Intelligent technologies in Nuclear Science Conference)||||C
IJCAR|International Joint Conference on Automated Reasoning|||B|A
IJCCI|International Joint Conference on Computational Intelligence||||C
IC3K|International Joint Conference on Knowledge Discovery, Knowledge Engineering and Knowledge Management||||C
IJCNLP|International Joint Conference on Natural Language Processing||||B
IJCRS (was RSCTC)|International Joint Conference on Rough Sets (2014 International Conference on Rough Sets and Current Trends in Computing joined with 3 others)||||C
RuleML+RR|International Joint Conference on Rules and Reasoning||||B
KES AMSTA|International KES Conference on Agents and Multiagent systems - Technologies and Applications||||C
INLG|International Natural Language Generation Conference||||B
INOC|International Network Optimization Conference||||C
PCS|International Picture Coding Symposium||||C
Algosensors|International Symposium on Algorithms and Experiments for Wireless Networks||||C
AROB|International Symposium on Artificial Life and Robotics||||C
ISARC|International Symposium on Automation and Robotics in Construction||||C
ISADS|International Symposium on Autonomous Decentralized Systems||||C
ISCO|International Symposium on Combinatorial Optimisation||||C
SBAC-PAD|International Symposium on Computer Architecture and High Performance Computing||||C
DDECS|International Symposium on Design and Diagnostics of Electronic Circuits and Systems||||C
DISC|International Symposium on Distributed Computing (was WDAG)||||A
DS-RT|International Symposium on Distributed Simulation and Real Time Applications||||C
SEA|International Symposium on Experimental Algorithms||||B
ISMIS|International Symposium on Foundations of Intelligent Systems||||C
FCT|International Symposium on Fundamentals of Computation Theory||||B
ISGC|International Symposium on Grids and Clouds (was International Symposium on Grid Computing)||||C
IAS|International Symposium on Information Assurance and Security||||C
ISITA|International Symposium on Information Theory and Its Applications||||C
INISTA|International Symposium on Innovations in Intelligent Systems and Applications||||C
LATIN|International Symposium on Latin American Theoretical Informatics||||B
ISoLA|International Symposium on Leveraging Applications of Formal Methods, Verification and Validation||||C
ISMM|International Symposium on Memory Management||||C
WiOpt|International Symposium on Modelling and Optimization in Mobile, Ad Hoc, and Wireless Networks||||B
ISNCC|International Symposium on Networks, Computers and Communications||||C
ISNN|International Symposium on Neural Networks||||C
Onward|International Symposium on New Ideas, New Paradigms, and Reflections on Programming and Software||||C
OPENSYM|International Symposium on Open Collaboration (was International Symposiums on Wikis)||||C
ISPDC|International Symposium on Parallel and Distributed Computing||||C
IPEC|International Symposium on Parameterized and Exact Computation (was IWPEC pre 2004)||||B
ISRR|International Symposium on Robotics Research||||C
SSBSE|International Symposium on Search Based Software Engineering||||B
SEAMS|International Symposium on Software Engineering for Adaptive and Self-Managing Systems||||A
SDH|International Symposium on Spatial Data Handling||||C
ISSDQ|International Symposium on Spatial Data Quality||||C
SPIRE|International Symposium on String Processing and Information Retrieval||||C
ISSAC|International Symposium on Symbolic and Algebraic Computation||||B
ISTAS|International Symposium on Technology and Society||||C
TIME|International Symposium on Temporal Representation and Reasoning||||C
MTNS|International Symposium on the Mathematical Theory of Networks and Systems||||C
GWC|International Wordnet Conference (Global Wordnet Conference)||||C
APPROX/RANDOM|International Workshop on Approximation Algorithms for Combinatorial Optimization Problems and International Conference on Randomization and Computation||||A
CIMA|International Workshop on Combinations of Intelligent Methods and Applications||||C
IWOCA|International Workshop on Combinatorial Algorithm||||C
IWCIA|International Workshop on Combinatorial Image Analysis: Theory and Applications||||C
COINE|International Workshop on Coordination, Organizations, Institutions, Norms and Ethics for Governance of Multi-Agent Systems (Ethics added 2020)||||C
CRITIS|International Workshop on Critical Information Infrastructures Security||||C
DaMoN|International Workshop on Data Management on New Hardware||||C
DOLAP|International Workshop on Data Warehousing and OLAP||||C
IWDW|International Workshop on Digital Watermarking||||C
DAS|International Workshop on Document Analysis Systems||||B
EOMAS|International Workshop on Enterprise and Organizational Modelling and Simulation||||C
FMIS|International Workshop on Formal Methods for interactive Systems||||C
WG|International Workshop on Graph-Theoretic Concepts in Computer Science||||B
HLPP|International workshop on High-Level Parallel Programming and Applications||||C
HIPS|International Workshop on High-Level Parallel Programming Models and Supportive Environments||||C
MISE|International Workshop on Modelling in Software Engineering||||C
MABS|International Workshop on MultiAgent Based Simulation||||C
MMSP|International Workshop on Multimedia Signal Processing||||C
PQCrypto|International Workshop on Post-Quantum Cryptography||||C
DX|International Workshop on Principles of Diagnosis||||C
SCOPES|International Workshop on Software and Compilers for Embedded Systems||||C
WAFR|International Workshop on the Algorithmic Foundations of Robotics||||C
VizSec|International Workshop on Visualization for Cyber Security||||C
W2GIS|International Workshop on Web and Wireless Geographical Information Systems||||C
WETICE|International Workshops on Enabling Technologies: Infrastructures for Collaborative Enterprises||||C
CAINE|ISCA International Conference on Computer Applications in Industry and Engineering||||C
IWSM Mensura|Joint Conference of the International Workshop on Software Measurement and the International Conference on Software Process and Product Measurement (IWSM and Mensura combined from 2007)||||C
KES IDT|KES International Symposium on Intelligent Decision Technologies||||C
K-CAP|Knowledge capture||||B
KV|Knowledge Visualization and Visual Thinking||||C
LREC|Language Resources and Evaluation Conference||||B
LDK|Language, Data and Knowledge||||C
CLEI|Latin American Conference on Informatics||||C
LAGOS|Latin-American Algorithms, Graphs and Optimization Symposium||||C
LPAR|Logic Programming and Automated Reasoning||||B
JELIA|Logics in Artificial Intelligence, European Conference||||B
MT SUMMIT|Machine Translation Summit||||C
MCU|Machines, Computations and Universality (was Universal Machines and Computations)||||C
MPC|Mathematics of Program Construction||||B
MUM|Mobile and Ubiquitous Multimedia (ACM)||||B
IOLTS|On-Line Testing and Robust System Design||||C
PACLIC|Pacific Asia Conference on Language, Information and Computation||||C
PRDC|Pacific Rim International Symposium on Dependable Computing||||C
PKAW|Pacific Rim Knowledge Acquisition Workshop||||C
PSIVT|Pacific-Rim Symposium on Image and Video Technology||||C
PLOP|Pattern Languages of Programs||||C
PADL|Practical Aspects of Declarative Languages||||C
PATAT|Practice and Theory of Automated Timetabling||||C
PSD|Privacy in Statistical Databases||||C
PROFES|Product Focused Software Process Improvement||||B
RoboCup|Robot Soccer World Cup||||C
DM|SIAM Conference on Discrete Mathematics||||C
OP|SIAM Conference on Optimization||||C
SiggraphA|SIGGRAPH Asia||||A*
SASHIMI|Simulation and Synthesis in Medical Imaging||||C
CARDIS|Smart Card Research and Advanced Application Conference||||C
SPICE|Software Process Improvement and Capability Determination||||C
SPLC|Software Product Lines Conference||||B
SSPR|Structural and Syntactical Pattern Recognition||||B
AAAC|Symposium of Asian Association for Algorithms and Computation||||C
ADBIS|Symposium on Advances in DB and Information Systems||||C
SSS|Symposium on Stabilization, Safety, and Security of Distributed Systems||||C
TEI|Tangible, Embedded, and Embodied Interaction||||B
COMPASS|The ACM SIGCAS/SIGCHI Conference on Computing and Sustainable Societies||||C
IE|The International Conference on Intelligent Environments||||B
VECoS|The International Conference on Verification and Evaluation of Computer and Communication Systems||||C
SoCS|The Symposium of Combinatorial Search||||B
DIAGRAMS|The Theory and Application of Diagrams||||C
TARK|Theoretical Aspects of Rationality and Knowledge||||B
TACAS|Tools and Algorithms for Construction and Analysis of Systems||||A
EuroVA|Visual Analytics||||C
VINCI|Visual Information Communication and Interaction||||C
WISTP|Workshop in Information Security Theory and Practices||||C
ALENEX|Workshop on Algorithm Engineering and Experiments||||A
ATMOS|Workshop on Algorithmic Approaches for Transportation Modelling, Optimization, and Systems||||C
WAW|Workshop on Algorithms And Models For The Web Graph||||C
WABI|Workshop on Algorithms in Bioinformatics||||C
Graph-hoc|Workshop on Applications of Graph Theory in Wireless Ad hoc Networks and Sensor Networks||||C
WAOA|Workshop on Approximation and Online Algorithms||||B
WCO|Workshop on Computational Optimization||||C
COPLAS|Workshop on Constraint Satisfaction for Planning and Scheduling||||C
DSM|Workshop on Domain Specific Modelling||||C
FDTC|Workshop on Fault Diagnosis and Tolerance in Cryptography||||C
FTfJP|Workshop on Formal Techniques for Java-like Programs||||C
JSSPP|Workshop on Job Scheduling Strategies for Parallel Processing||||C
WoLLIC|Workshop on Logic, Language, Information and Computation||||C
PLOS|Workshop on Programming Languages and Operating Systems||||C
WAIFI|Workshop on the Arithmetic of Finite Fields||||C
ED-MEDIA|World Conference on Educational Multimedia, Hypermedia and Telecommunications||||C
WorldCIST|World Conference on Information Systems and Technologies||||C
RSS|Robotics Science and Systems||conf/rss||A*
CoG|IEEE Conference on Games||conf/cig||C
SIGGRAPH Asia|ACM SIGGRAPH Annual Conference in Asia||conf/siggrapha||A*
APWeb-WAIM|APWeb-WAIM joint international conference on Web and Big Data||conf/APWeb|C|C
JCC|International Conference on JointCloud Computing||conf/N|C|
HICSS|Hawaii International Conference on System Sciences||conf/hicss||A
DFRWS APAC|Digital Forensic Research Workshop Asia Pacific||conf/di|C|
ICSE-CHASE|International Conference on Cooperative and Human Aspects of Software||conf/icse-chase||B
Nature|Nature||journals/nature||
Science|Science||journals/science||
PNAS|Proceedings of the National Academy of Sciences||journals/pnas||
Cell|Cell||journals/cell||
Nat. Commun.|Nature Communications||journals/natcomm||
Nat. Med.|Nature Medicine||journals/natmed||
Nat. Methods|Nature Methods||journals/natmethods||
Nat. Mach. Intell.|Nature Machine Intelligence||journals/natmi||
Nat. Comput. Sci.|Nature Computational Science||journals/ncs||
Nat. Biotechnol.|Nature Biotechnology||journals/natbiotech||
Sci. Adv.|Science Advances||journals/sciadv||
Sci. Robot.|Science Robotics||journals/scirobotics||
Sci. Rep.|Scientific Reports||journals/scirep||
CACM|Communications of the ACM||journals/cacm||
CSUR|ACM Computing Surveys||journals/csur||
CCR|ACM SIGCOMM Computer Communication Review||journals/ccr||
COMML|IEEE Communications Letters||journals/icl||
COMMAG|IEEE Communications Magazine||journals/cm||
COMST|IEEE Communications Surveys & Tutorials||journals/comsur||
WCL|IEEE Wireless Communications Letters||journals/wcl||
TVT|IEEE Transactions on Vehicular Technology||journals/tvt||
TSP|IEEE Transactions on Signal Processing||journals/tsp||
TCCN|IEEE Transactions on Cognitive Communications and Networking||journals/tccn||
TGCN|IEEE Transactions on Green Communications and Networking||journals/tgcn||
OJCOMS|IEEE Open Journal of the Communications Society||journals/ojcomsoc||
IEEE Access|IEEE Access||journals/access||
RA-L|IEEE Robotics and Automation Letters||journals/ral||
IJRR|International Journal of Robotics Research||journals/ijrr||
TMLR|Transactions on Machine Learning Research||journals/tmlr||
MLSys|Conference on Machine Learning and Systems||conf/mlsys||
CoRL|Conference on Robot Learning||conf/corl||
COLM|Conference on Language Modeling||conf/colm||
`;
