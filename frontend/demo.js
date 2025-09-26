// AAI Protocol Demo (static)
// Requires: ethers v5 UMD loaded in demo.html

const ls = {
  get(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : def;
    } catch {
      return def;
    }
  },
  set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }
};

const el = (id) => document.getElementById(id);
const logEl = () => document.getElementById('log');

function log(msg, cls = 'ok') {
  const t = new Date().toLocaleTimeString();
  logEl().innerHTML = `[${t}] ${msg}\n` + logEl().innerHTML;
}

function toBytes32(input) {
  // If already a 0x hex string of length 66, assume bytes32
  if (typeof input === 'string' && /^0x[0-9a-fA-F]{64}$/.test(input)) return input;
  // Else hash the utf8 text
  return ethers.utils.keccak256(ethers.utils.toUtf8Bytes(String(input || '')));
}

function toBytes(input) {
  if (typeof input === 'string' && input.startsWith('0x')) return input;
  return ethers.utils.hexlify(ethers.utils.toUtf8Bytes(String(input || '')));
}

function bytes4Of(name) {
  // bytes4(keccak256(name))
  const h = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(name));
  return '0x' + h.slice(2, 10);
}

const ABI = {
  AAIProtocol: [
    { inputs: [ {name:'pType', type:'bytes4'}, {name:'data', type:'bytes'} ], name:'propose', outputs:[{name:'id', type:'uint256'}], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'}, {name:'support', type:'bool'} ], name:'voteState', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'}, {name:'support', type:'bool'}, {name:'weight', type:'uint256'} ], name:'votePublic', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'} ], name:'enact', outputs:[], stateMutability:'nonpayable', type:'function' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'}, {indexed:false,name:'pType',type:'bytes4'}, {indexed:true,name:'proposer',type:'address'} ], name:'ProposalCreated', type:'event' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'} ], name:'ProposalEnacted', type:'event' }
  ],
  AAILLCFactory: [
    { anonymous:false, inputs:[ {indexed:true,name:'llc',type:'address'}, {indexed:false,name:'founderHash',type:'bytes32'}, {indexed:false,name:'hostAgreementHash',type:'bytes32'}, {indexed:false,name:'controller',type:'address'}, {indexed:false,name:'sffEscrow',type:'address'} ], name:'LLCDeployed', type:'event' }
  ],
  SovereignRegistry: [
    { anonymous:false, inputs:[ {indexed:true,name:'docHash',type:'bytes32'}, {indexed:true,name:'issuer',type:'address'}, {indexed:false,name:'timestamp',type:'uint256'} ], name:'HostAgreementRecorded', type:'event' },
    { inputs:[{name:'_protocol',type:'address'}], name:'setProtocol', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'_factory',type:'address'}], name:'setFactory', outputs:[], stateMutability:'nonpayable', type:'function' }
  ],
  AAILLC: [
    { inputs:[{name:'metadataHash',type:'bytes32'}], name:'registerPCI', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'tokenSpec',type:'bytes'}], name:'issueSecurityToken', outputs:[{name:'tokenId',type:'bytes32'},{name:'token',type:'address'}], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'tokenId',type:'bytes32'},{name:'to',type:'address'},{name:'amount',type:'uint256'}], name:'mint', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'trancheId',type:'uint8'},{name:'evidence',type:'bytes'}], name:'triggerVesting', outputs:[], stateMutability:'nonpayable', type:'function' },
    { anonymous:false, inputs:[ {indexed:false,name:'tokenId',type:'bytes32'}, {indexed:false,name:'token',type:'address'} ], name:'TokenIssued', type:'event' }
  ],
  ComplianceSecurityToken: [
    { inputs:[{name:'who',type:'address'},{name:'allowed',type:'bool'}], name:'setWhitelist', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'spender',type:'address'},{name:'amount',type:'uint256'}], name:'approve', outputs:[{type:'bool'}], stateMutability:'nonpayable', type:'function' }
  ],
  DAZExchangeStub: [
    { inputs:[{name:'token',type:'address'}], name:'list', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'who',type:'address'},{name:'allowed',type:'bool'}], name:'setKYC', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs:[{name:'token',type:'address'},{name:'to',type:'address'},{name:'amount',type:'uint256'}], name:'trade', outputs:[], stateMutability:'nonpayable', type:'function' }
  ]
};

let provider, signer;

async function getProvider() {
  const cfg = ls.get('aai_demo_network', { rpcUrl: el('rpcUrl').value || 'http://127.0.0.1:8545', chainId: Number(el('chainId').value || 31337) });
  if (window.ethereum) {
    provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
  } else {
    provider = new ethers.providers.JsonRpcProvider(cfg.rpcUrl, cfg.chainId);
  }
  return provider;
}

async function getSigner() {
  if (!provider) await getProvider();
  if (provider.getSigner) {
    signer = provider.getSigner();
    return signer;
  }
  throw new Error('No signer available. Use a browser wallet like MetaMask.');
}

function getAddrs() {
  return ls.get('aai_demo_addrs', {
    protocol: el('addr-protocol').value.trim(),
    registry: el('addr-registry').value.trim(),
    factory: el('addr-factory').value.trim(),
    escrow: el('addr-escrow').value.trim(),
    exchange: el('addr-exchange').value.trim()
  });
}

function saveAddrs() {
  const cfg = getAddrs();
  ls.set('aai_demo_addrs', cfg);
  log('Saved addresses');
}

function loadAddrs() {
  const cfg = ls.get('aai_demo_addrs', {});
  if (cfg.protocol) el('addr-protocol').value = cfg.protocol;
  if (cfg.registry) el('addr-registry').value = cfg.registry;
  if (cfg.factory) el('addr-factory').value = cfg.factory;
  if (cfg.escrow) el('addr-escrow').value = cfg.escrow;
  if (cfg.exchange) el('addr-exchange').value = cfg.exchange;
  log('Loaded addresses');
}

function saveNetwork() {
  const cfg = { rpcUrl: el('rpcUrl').value.trim() || 'http://127.0.0.1:8545', chainId: Number(el('chainId').value || 31337) };
  ls.set('aai_demo_network', cfg);
  log(`Saved network ${cfg.rpcUrl} (chainId ${cfg.chainId})`);
}

async function switchToLocalChain() {
  try {
    if (!window.ethereum) throw new Error('No injected wallet');
    const params = {
      chainId: '0x7A69',
      chainName: 'Anvil Local 31337',
      nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
      rpcUrls: ['http://127.0.0.1:8545'],
      blockExplorerUrls: []
    };
    try { await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [params] }); } catch {}
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x7A69' }] });
    el('rpcUrl').value = 'http://127.0.0.1:8545';
    el('chainId').value = '31337';
    saveNetwork();
    log('Switched to local chain 31337');
  } catch (e) {
    log(`Switch failed: ${e.message || e}`, 'err');
  }
}

async function connectWallet() {
  await getProvider();
  if (!window.ethereum) {
    log('No injected wallet. Configure RPC URL and use a local signer instead.', 'warn');
    return;
  }
  await window.ethereum.request({ method: 'eth_requestAccounts' });
  const s = await getSigner();
  const addr = await s.getAddress();
  el('account').innerText = `Connected: ${addr}`;
  log(`Connected wallet ${addr}`);
}

function iface(name) { return new ethers.utils.Interface(ABI[name]); }

async function getContracts() {
  const { protocol, registry, factory } = getAddrs();
  if (!protocol || !factory) throw new Error('Please enter Protocol and Factory addresses.');
  await getSigner();
  const protocolC = new ethers.Contract(protocol, ABI.AAIProtocol, signer);
  const registryI = iface('SovereignRegistry');
  const factoryI = iface('AAILLCFactory');
  return { protocolC, registryI, factoryI, factoryAddr: factory };
}

async function loadAddressesJson() {
  const res = await fetch('addresses.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (j.protocol) el('addr-protocol').value = j.protocol;
  if (j.registry) el('addr-registry').value = j.registry;
  if (j.factory) el('addr-factory').value = j.factory;
  if (j.escrow) el('addr-escrow').value = j.escrow;
  if (j.exchange) el('addr-exchange').value = j.exchange;
  saveAddrs();
  if (j.rpcUrl) { el('rpcUrl').value = j.rpcUrl; saveNetwork(); }
  return j;
}

async function registerHostAgreement() {
  try {
    const { protocolC, registryI } = await getContracts();
    const input = el('docHashInput').value.trim();
    const docHash = toBytes32(input);
    const pType = bytes4Of('REGISTER_HOST_AGREEMENT');
    const data = ethers.utils.defaultAbiCoder.encode(['bytes32'], [docHash]);

    const id = await protocolC.callStatic.propose(pType, data);
    const tx = await protocolC.propose(pType, data);
    log(`Propose REGISTER_HOST_AGREEMENT tx: ${tx.hash}`);
    await tx.wait();

    await (await protocolC.voteState(id, true)).wait();
    await (await protocolC.votePublic(id, true, 1)).wait();
    const enactTx = await protocolC.enact(id);
    const rec = await enactTx.wait();
    log(`Enacted proposal #${id} (Host Agreement) tx: ${enactTx.hash}`);

    // Try to find HostAgreementRecorded event in logs
    try {
      const parsed = rec.logs
        .map(l => { try { return registryI.parseLog(l); } catch { return null; } })
        .filter(Boolean);
      const ev = parsed.find(p => p.name === 'HostAgreementRecorded');
      if (ev) log(`Registry recorded Host Agreement: ${ev.args.docHash}`);
    } catch {}
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function createLLC() {
  try {
    const { protocolC, factoryI, factoryAddr } = await getContracts();
    const docInput = el('docHashInput').value.trim();
    const founderInput = el('founderHashInput').value.trim();
    const vcInput = el('holdingVCInput').value.trim();
    const controllerInput = el('controllerInput').value.trim();

    const docHash = toBytes32(docInput);
    const founderHash = toBytes32(founderInput);
    const holdingVC = toBytes(vcInput || 'vc');

    const controller = controllerInput || await signer.getAddress();
    const { escrow } = getAddrs();
    if (!escrow) throw new Error('Please enter SFFEscrowVesting address.');

    const pType = bytes4Of('CREATE_AAI_LLC');
    const data = ethers.utils.defaultAbiCoder.encode(['bytes32','bytes32','bytes','address','address'], [founderHash, docHash, holdingVC, controller, escrow]);

    const id = await protocolC.callStatic.propose(pType, data);
    const tx = await protocolC.propose(pType, data);
    log(`Propose CREATE_AAI_LLC tx: ${tx.hash}`);
    await tx.wait();

    await (await protocolC.voteState(id, true)).wait();
    await (await protocolC.votePublic(id, true, 1)).wait();
    const enactTx = await protocolC.enact(id);
    const rec = await enactTx.wait();
    log(`Enacted proposal #${id} (Create LLC) tx: ${enactTx.hash}`);

    // Parse LLCDeployed from factory logs
    let llc = null;
    try {
      const parsed = rec.logs
        .map(l => { try { if (l.address.toLowerCase() !== factoryAddr.toLowerCase()) return null; return factoryI.parseLog(l); } catch { return null; } })
        .filter(Boolean);
      const ev = parsed.find(p => p.name === 'LLCDeployed');
      if (ev) {
        llc = ev.args.llc;
        el('latestLLC').innerText = `LLC: ${llc}`;
        ls.set('aai_latest_llc', { llc });
        log(`LLC deployed at ${llc}`);
      } else {
        log('LLCDeployed event not found — check addresses and logs', 'warn');
      }
    } catch (err) {
      log(`Parse error: ${err.message || err}`, 'warn');
    }
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function issueToken() {
  try {
    await getSigner();
    const llcAddr = el('llcAddrInput').value.trim() || (ls.get('aai_latest_llc', {}).llc || '');
    if (!llcAddr) throw new Error('Provide LLC address or create one first');
    const llc = new ethers.Contract(llcAddr, ABI.AAILLC, signer);

    const tx = await llc.issueSecurityToken('0x');
    const rec = await tx.wait();
    const llcI = iface('AAILLC');
    const parsed = rec.logs.map(l => { try { return llcI.parseLog(l); } catch { return null; } }).filter(Boolean);
    const ev = parsed.find(p => p.name === 'TokenIssued');
    if (!ev) throw new Error('TokenIssued event not found');
    const tokenId = ev.args.tokenId;
    const token = ev.args.token;
    el('latestToken').innerText = `Token: ${token}`;
    el('tokenAddrInput').value = token;
    ls.set('aai_latest_token', { llc: llcAddr, token, tokenId });
    log(`Issued token ${token} with tokenId ${tokenId}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function tokenWhitelist() {
  try {
    await getSigner();
    const tokenAddr = el('tokenAddrInput').value.trim() || (ls.get('aai_latest_token', {}).token || '');
    if (!tokenAddr) throw new Error('Provide token address or issue a token first');
    const who = el('kycAddrInput').value.trim();
    if (!who) throw new Error('Enter address to whitelist');
    const token = new ethers.Contract(tokenAddr, ABI.ComplianceSecurityToken, signer);
    const tx = await token.setWhitelist(who, true);
    await tx.wait();
    log(`Whitelisted ${who} in token ${tokenAddr}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function mintToken() {
  try {
    await getSigner();
    const latest = ls.get('aai_latest_token', {});
    const llcAddr = el('llcAddrInput').value.trim() || latest.llc;
    const tokenId = latest.tokenId;
    if (!llcAddr || !tokenId) throw new Error('Missing LLC or tokenId. Issue token first.');
    const to = el('mintToInput').value.trim();
    const amtStr = el('mintAmtInput').value.trim() || '0';
    const amount = ethers.utils.parseEther(amtStr);
    const llc = new ethers.Contract(llcAddr, ABI.AAILLC, signer);
    const tx = await llc.mint(tokenId, to, amount);
    await tx.wait();
    log(`Minted ${amtStr} to ${to}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function exList() {
  try {
    await getSigner();
    const { exchange } = getAddrs();
    if (!exchange) throw new Error('Enter DAZExchangeStub address');
    const tokenAddr = el('tokenAddrInput').value.trim() || (ls.get('aai_latest_token', {}).token || '');
    if (!tokenAddr) throw new Error('Provide token address');
    const ex = new ethers.Contract(exchange, ABI.DAZExchangeStub, signer);
    const tx = await ex.list(tokenAddr);
    await tx.wait();
    log(`Listed token ${tokenAddr} on exchange ${exchange}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function exKyc() {
  try {
    await getSigner();
    const { exchange } = getAddrs();
    if (!exchange) throw new Error('Enter DAZExchangeStub address');
    const a = el('exKycAInput').value.trim();
    const b = el('exKycBInput').value.trim();
    const ex = new ethers.Contract(exchange, ABI.DAZExchangeStub, signer);
    if (a) await (await ex.setKYC(a, true)).wait();
    if (b) await (await ex.setKYC(b, true)).wait();
    log(`Exchange KYC set for ${a} and ${b}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function approveExchange() {
  try {
    await getSigner();
    const { exchange } = getAddrs();
    if (!exchange) throw new Error('Enter DAZExchangeStub address');
    const tokenAddr = el('tokenAddrInput').value.trim() || (ls.get('aai_latest_token', {}).token || '');
    if (!tokenAddr) throw new Error('Provide token address');
    const amtStr = el('approveAmtInput').value.trim() || '0';
    const amount = ethers.utils.parseEther(amtStr);
    const token = new ethers.Contract(tokenAddr, ABI.ComplianceSecurityToken, signer);
    const tx = await token.approve(exchange, amount);
    await tx.wait();
    log(`Approved exchange to spend ${amtStr} from your balance`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function tradeExchange() {
  try {
    await getSigner();
    const { exchange } = getAddrs();
    if (!exchange) throw new Error('Enter DAZExchangeStub address');
    const tokenAddr = el('tokenAddrInput').value.trim() || (ls.get('aai_latest_token', {}).token || '');
    const to = el('tradeToInput').value.trim();
    const amtStr = el('tradeAmtInput').value.trim() || '0';
    const amount = ethers.utils.parseEther(amtStr);
    const ex = new ethers.Contract(exchange, ABI.DAZExchangeStub, signer);
    const tx = await ex.trade(tokenAddr, to, amount);
    await tx.wait();
    log(`Trade executed: -> ${to} amount ${amtStr}`);
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

async function wireRegistry() {
  try {
    await getSigner();
    const { protocol, registry, factory } = getAddrs();
    if (!protocol || !registry || !factory) throw new Error('Enter Protocol, Registry, and Factory addresses');
    const reg = new ethers.Contract(registry, ABI.SovereignRegistry, signer);
    await (await reg.setProtocol(protocol)).wait();
    await (await reg.setFactory(factory)).wait();
    log('Wired registry to protocol and factory');
  } catch (e) {
    log(`Error: ${e.message || e}`, 'err');
  }
}

// Stepper helpers
function setStep(id, status) {
  const li = el(id);
  if (!li) return;
  li.classList.remove('active', 'done', 'error');
  if (status) li.classList.add(status);
}

// Guided demo orchestrator
async function runGuidedDemo() {
  try {
    // Step 1: Connect wallet
    setStep('step-connect', 'active');
    try { await connectWallet(); setStep('step-connect', 'done'); } catch { setStep('step-connect', 'error'); }

    // Step 2: Load addresses
    setStep('step-load', 'active');
    try { await loadAddressesJson(); setStep('step-load', 'done'); } catch (e) { log(`addresses.json not found; fill addresses manually`, 'warn'); setStep('step-load', 'error'); }

    // Step 3: Host agreement via governance
    setStep('step-govern', 'active');
    el('docHashInput').value = 'Host Agreement v0';
    await registerHostAgreement();
    setStep('step-govern', 'done');

    // Step 4: Create LLC via governance
    setStep('step-llc', 'active');
    el('founderHashInput').value = 'Founder v0';
    el('holdingVCInput').value = 'vc';
    el('controllerInput').value = '';
    await createLLC();
    setStep('step-llc', 'done');

    // Step 5: Token issuance, KYC, mint
    setStep('step-token', 'active');
    await issueToken();
    const trader = await (await getSigner()).getAddress();
    const recipient = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'; // Anvil account #1
    el('kycAddrInput').value = trader; await tokenWhitelist();
    el('kycAddrInput').value = recipient; await tokenWhitelist();
    el('mintToInput').value = trader;
    el('mintAmtInput').value = '100';
    await mintToken();
    setStep('step-token', 'done');

    // Step 6: Exchange listing, KYC, approve, trade
    setStep('step-exchange', 'active');
    await exList();
    el('exKycAInput').value = trader;
    el('exKycBInput').value = recipient;
    await exKyc();
    el('approveAmtInput').value = '10';
    await approveExchange();
    el('tradeToInput').value = recipient;
    el('tradeAmtInput').value = '10';
    await tradeExchange();
    setStep('step-exchange', 'done');

    log('Guided demo complete');
  } catch (e) {
    log(`Guided demo error: ${e.message || e}`, 'err');
  }
}

function initUI() {
  // Prefill saved config
  const net = ls.get('aai_demo_network', { rpcUrl: 'http://127.0.0.1:8545', chainId: 31337 });
  el('rpcUrl').value = net.rpcUrl;
  el('chainId').value = net.chainId;

  const addrs = ls.get('aai_demo_addrs', {});
  if (addrs.protocol) el('addr-protocol').value = addrs.protocol;
  if (addrs.registry) el('addr-registry').value = addrs.registry;
  if (addrs.factory) el('addr-factory').value = addrs.factory;
  if (addrs.escrow) el('addr-escrow').value = addrs.escrow;
  if (addrs.exchange) el('addr-exchange').value = addrs.exchange;

  // Bind events
  el('btn-connect').onclick = connectWallet;
  el('btn-save-network').onclick = saveNetwork;
  const sw = el('btn-switch-network'); if (sw) sw.onclick = switchToLocalChain;
  el('btn-save-addrs').onclick = saveAddrs;
  el('btn-load-addrs').onclick = loadAddrs;
  el('btn-load-json').onclick = async () => { try { await loadAddressesJson(); log('Loaded addresses.json'); } catch (e) { log(`Failed to load addresses.json: ${e.message || e}`, 'err'); } };
  el('btn-wire-registry').onclick = wireRegistry;
  el('btn-register-host').onclick = registerHostAgreement;
  el('btn-create-llc').onclick = createLLC;
  el('btn-issue-token').onclick = issueToken;
  el('btn-token-kyc').onclick = tokenWhitelist;
  el('btn-mint').onclick = mintToken;
  el('btn-ex-list').onclick = exList;
  el('btn-ex-kyc').onclick = exKyc;
  el('btn-approve').onclick = approveExchange;
  el('btn-trade').onclick = tradeExchange;
  const run = el('btn-run-guided'); if (run) run.onclick = runGuidedDemo;

  log('Demo UI ready');
}

window.addEventListener('DOMContentLoaded', initUI);
