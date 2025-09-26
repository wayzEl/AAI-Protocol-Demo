// AAI Protocol Governance Dashboard
// Requires: ethers v5 UMD loaded in governance.html

// --- Utilities ---
const el = (id) => document.getElementById(id);
const logEl = () => document.getElementById('log');

const ls = {
  get(key, def) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

function log(msg, cls = 'ok') {
  const t = new Date().toLocaleTimeString();
  logEl().innerHTML = `[${t}] ${msg}\n` + logEl().innerHTML;
}

function toBytes32(input) {
  if (typeof input === 'string' && /^0x[0-9a-fA-F]{64}$/.test(input)) return input;
  return ethers.utils.keccak256(ethers.utils.toUtf8Bytes(String(input || '')));
}

function toBytes(input) {
  if (typeof input === 'string' && input.startsWith('0x')) return input;
  return ethers.utils.hexlify(ethers.utils.toUtf8Bytes(String(input || '')));
}

function bytes4Of(name) {
  const h = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(name));
  return '0x' + h.slice(2, 10);
}

// --- ABI ---
const ABI = {
  AAIProtocol: [
    // writes
    { inputs: [ {name:'pType', type:'bytes4'}, {name:'data', type:'bytes'} ], name:'propose', outputs:[{name:'id', type:'uint256'}], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'}, {name:'support', type:'bool'} ], name:'voteState', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'}, {name:'support', type:'bool'}, {name:'weight', type:'uint256'} ], name:'votePublic', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'id', type:'uint256'} ], name:'enact', outputs:[], stateMutability:'nonpayable', type:'function' },
    { inputs: [ {name:'stateQ', type:'uint256'}, {name:'publicQ', type:'uint256'} ], name:'setThresholds', outputs:[], stateMutability:'nonpayable', type:'function' },
    // reads
    { inputs: [], name:'lastProposalId', outputs:[{type:'uint256'}], stateMutability:'view', type:'function' },
    { inputs: [{name:'id',type:'uint256'}], name:'proposals', outputs:[
      {name:'pType',type:'bytes4'},
      {name:'data',type:'bytes'},
      {name:'stateYes',type:'uint256'},
      {name:'publicYes',type:'uint256'},
      {name:'executed',type:'bool'}
    ], stateMutability:'view', type:'function' },
    { inputs: [], name:'stateThreshold', outputs:[{type:'uint256'}], stateMutability:'view', type:'function' },
    { inputs: [], name:'publicThreshold', outputs:[{type:'uint256'}], stateMutability:'view', type:'function' },
    // events
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'}, {indexed:false,name:'pType',type:'bytes4'}, {indexed:true,name:'proposer',type:'address'} ], name:'ProposalCreated', type:'event' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'}, {indexed:false,name:'voter',type:'address'}, {indexed:false,name:'support',type:'bool'}, {indexed:false,name:'newYes',type:'uint256'} ], name:'VotedState', type:'event' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'}, {indexed:false,name:'voter',type:'address'}, {indexed:false,name:'support',type:'bool'}, {indexed:false,name:'newYes',type:'uint256'} ], name:'VotedPublic', type:'event' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'} ], name:'ProposalPassed', type:'event' },
    { anonymous:false, inputs:[ {indexed:true,name:'id',type:'uint256'} ], name:'ProposalEnacted', type:'event' }
  ]
};

const PTYPES = {
  REGISTER_HOST_AGREEMENT: bytes4Of('REGISTER_HOST_AGREEMENT'),
  CREATE_AAI_LLC: bytes4Of('CREATE_AAI_LLC')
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

function getAddrs() {
  return ls.get('aai_demo_addrs', {
    protocol: el('addr-protocol').value.trim(),
    registry: el('addr-registry').value.trim(),
    factory: el('addr-factory').value.trim(),
  });
}

function saveAddrs() { ls.set('aai_demo_addrs', getAddrs()); log('Saved addresses'); }

function loadAddrs() {
  const cfg = ls.get('aai_demo_addrs', {});
  if (cfg.protocol) el('addr-protocol').value = cfg.protocol;
  if (cfg.registry) el('addr-registry').value = cfg.registry;
  if (cfg.factory) el('addr-factory').value = cfg.factory;
  log('Loaded addresses');
}

async function loadAddressesJson() {
  const res = await fetch('addresses.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (j.protocol) el('addr-protocol').value = j.protocol;
  if (j.registry) el('addr-registry').value = j.registry;
  if (j.factory) el('addr-factory').value = j.factory;
  // Merge and persist all relevant addresses, including escrow if present
  const cur = ls.get('aai_demo_addrs', {});
  const next = {
    ...cur,
    protocol: j.protocol || cur.protocol || '',
    registry: j.registry || cur.registry || '',
    factory: j.factory || cur.factory || '',
    escrow: j.escrow || cur.escrow || ''
  };
  ls.set('aai_demo_addrs', next);
  // Prefill escrow input if present in JSON
  if (j.escrow) { const esc = el('escrowInput'); if (esc) esc.value = j.escrow; }
  if (j.rpcUrl) { el('rpcUrl').value = j.rpcUrl; saveNetwork(); }
  log('Loaded addresses.json');
  return j;
}

function iface(name) { return new ethers.utils.Interface(ABI[name]); }

async function getProtocol() {
  const { protocol } = getAddrs();
  if (!protocol) throw new Error('Enter AAIProtocol address');
  await getSigner();
  return new ethers.Contract(protocol, ABI.AAIProtocol, signer);
}

function pTypeName(pTypeHex) {
  const LUT = {
    [PTYPES.REGISTER_HOST_AGREEMENT]: 'REGISTER_HOST_AGREEMENT',
    [PTYPES.CREATE_AAI_LLC]: 'CREATE_AAI_LLC'
  };
  return LUT[pTypeHex] || `Unknown(${pTypeHex})`;
}

function tryDecodeData(pTypeHex, dataHex) {
  try {
    if (pTypeHex === PTYPES.REGISTER_HOST_AGREEMENT) {
      const [docHash] = ethers.utils.defaultAbiCoder.decode(['bytes32'], dataHex);
      return `docHash=${docHash}`;
    } else if (pTypeHex === PTYPES.CREATE_AAI_LLC) {
      const [founderHash, hostHash, holdingVC, controller, sff] = ethers.utils.defaultAbiCoder.decode(['bytes32','bytes32','bytes','address','address'], dataHex);
      const vcPreview = holdingVC.length > 18 ? (holdingVC.slice(0, 18) + '…') : holdingVC;
      return `founder=${founderHash}, host=${hostHash}, ctrl=${controller}, escrow=${sff}, vc=${vcPreview}`;
    }
  } catch {}
  // fallback preview
  try {
    return dataHex && dataHex.length > 18 ? (dataHex.slice(0, 18) + '…') : dataHex;
  } catch { return ''; }
}

async function refreshThresholds() {
  try {
    const p = await getProtocol();
    const stateQ = await p.stateThreshold();
    const publicQ = await p.publicThreshold();
    el('stateQ').innerText = stateQ.toString();
    el('publicQ').innerText = publicQ.toString();
  } catch (e) {
    log(`Failed to read thresholds: ${e.message || e}`, 'err');
  }
}

async function setThresholds() {
  try {
    const p = await getProtocol();
    const sQ = el('in-stateQ').value.trim();
    const pQ = el('in-publicQ').value.trim();
    if (!sQ || !pQ) throw new Error('Enter both thresholds');
    const tx = await p.setThresholds(ethers.BigNumber.from(sQ), ethers.BigNumber.from(pQ));
    log(`setThresholds tx: ${tx.hash}`);
    await tx.wait();
    await refreshThresholds();
  } catch (e) {
    log(`Failed to set thresholds: ${e.message || e}`, 'err');
  }
}

// --- Propose ---
async function proposeHost() {
  try {
    const p = await getProtocol();
    const input = el('docHashInput').value.trim();
    const docHash = toBytes32(input);
    const pType = PTYPES.REGISTER_HOST_AGREEMENT;
    const data = ethers.utils.defaultAbiCoder.encode(['bytes32'], [docHash]);

    const predictedId = await p.callStatic.propose(pType, data);
    const tx = await p.propose(pType, data);
    log(`Proposed REGISTER_HOST_AGREEMENT (id ~ ${predictedId}) tx: ${tx.hash}`);
    await tx.wait();
    await refreshProposals();
  } catch (e) { log(`Error: ${e.message || e}`, 'err'); }
}

async function proposeLLC() {
  try {
    const p = await getProtocol();
    const founderHash = toBytes32(el('founderHashInput').value.trim());
    const hostHash = toBytes32(el('hostHashInput').value.trim());
    const holdingVC = toBytes(el('holdingVCInput').value.trim() || 'vc');
    const controller = el('controllerInput').value.trim() || await (await getSigner()).getAddress();
    const escrowAddr = el('escrowInput').value.trim() || ls.get('aai_demo_addrs', {}).escrow || '';
    if (!escrowAddr) throw new Error('Provide SFFEscrowVesting address');

    const pType = PTYPES.CREATE_AAI_LLC;
    const data = ethers.utils.defaultAbiCoder.encode(['bytes32','bytes32','bytes','address','address'], [founderHash, hostHash, holdingVC, controller, escrowAddr]);

    const predictedId = await p.callStatic.propose(pType, data);
    const tx = await p.propose(pType, data);
    log(`Proposed CREATE_AAI_LLC (id ~ ${predictedId}) tx: ${tx.hash}`);
    await tx.wait();
    await refreshProposals();
  } catch (e) { log(`Error: ${e.message || e}`, 'err'); }
}

// --- Voting / enactment ---
async function voteStateYes(id) {
  try { const p = await getProtocol(); const tx = await p.voteState(id, true); log(`voteState yes #${id} tx: ${tx.hash}`); await tx.wait(); await refreshProposals(); } catch (e) { log(`voteState error: ${e.message || e}`, 'err'); }
}
async function votePublicYes(id) {
  try { const p = await getProtocol(); const tx = await p.votePublic(id, true, 1); log(`votePublic yes #${id} tx: ${tx.hash}`); await tx.wait(); await refreshProposals(); } catch (e) { log(`votePublic error: ${e.message || e}`, 'err'); }
}
async function enact(id) {
  try { const p = await getProtocol(); const tx = await p.enact(id); log(`enact #${id} tx: ${tx.hash}`); await tx.wait(); await refreshProposals(); } catch (e) { log(`enact error: ${e.message || e}`, 'err'); }
}

// --- Table rendering ---
function statusPill(passed, executed) {
  if (executed) return '<span class="pill status-executed">executed</span>';
  if (passed) return '<span class="pill status-passed">passed</span>';
  return '<span class="pill status-open">open</span>';
}

async function refreshProposals() {
  try {
    const p = await getProtocol();
    const total = (await p.lastProposalId()).toNumber();
    el('totalProposals').innerText = total ? `Total: ${total}` : '';

    const showCount = parseInt(el('showCount').value || '25', 10);
    const start = Math.max(1, total - showCount + 1);

    // Read thresholds once
    const [stateQ, publicQ] = await Promise.all([p.stateThreshold(), p.publicThreshold()]);

    const rows = [];
    for (let id = total; id >= start; id--) {
      // eslint-disable-next-line no-await-in-loop
      const prop = await p.proposals(id);
      const pTypeHex = prop.pType;
      const typeName = pTypeName(pTypeHex);
      const dataPreview = tryDecodeData(pTypeHex, prop.data);
      const sYes = prop.stateYes.toString();
      const pYes = prop.publicYes.toString();
      const passed = (prop.stateYes.gte(stateQ) && prop.publicYes.gte(publicQ));
      const executed = prop.executed;

      rows.push(`
        <tr>
          <td>${id}</td>
          <td>${typeName}</td>
          <td style="font-family: ui-monospace, monospace; font-size: 12px;">${dataPreview}</td>
          <td>${sYes}</td>
          <td>${pYes}</td>
          <td>${statusPill(passed, executed)}</td>
          <td>
            <button data-act="vote-state" data-id="${id}">Vote State ✓</button>
            <button data-act="vote-public" data-id="${id}">Vote Public ✓</button>
            <button data-act="enact" data-id="${id}">Enact</button>
          </td>
        </tr>`);
    }
    el('proposalsBody').innerHTML = rows.join('\n');
  } catch (e) {
    log(`Failed to refresh proposals: ${e.message || e}`, 'err');
  }
}

function attachTableHandlers() {
  const body = el('proposalsBody');
  body.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    const act = t.getAttribute('data-act');
    const idStr = t.getAttribute('data-id');
    if (!act || !idStr) return;
    const id = parseInt(idStr, 10);
    if (act === 'vote-state') voteStateYes(id);
    if (act === 'vote-public') votePublicYes(id);
    if (act === 'enact') enact(id);
  });
}

// --- Event listeners ---
let eventListener;
async function startEventStream() {
  try {
    const p = await getProtocol();
    const filterAll = {
      address: p.address,
      topics: []
    };
    if (eventListener) provider.off(filterAll, eventListener);
    eventListener = (logEntry) => {
      try {
        const parsed = p.interface.parseLog(logEntry);
        if (parsed.name === 'ProposalCreated') log(`Event: ProposalCreated #${parsed.args.id} type=${pTypeName(parsed.args.pType)}`);
        if (parsed.name === 'VotedState') log(`Event: VotedState #${parsed.args.id} newYes=${parsed.args.newYes}`);
        if (parsed.name === 'VotedPublic') log(`Event: VotedPublic #${parsed.args.id} newYes=${parsed.args.newYes}`);
        if (parsed.name === 'ProposalPassed') log(`Event: ProposalPassed #${parsed.args.id}`);
        if (parsed.name === 'ProposalEnacted') log(`Event: ProposalEnacted #${parsed.args.id}`);
        // Refresh quietly without spamming logs
        refreshProposals();
      } catch {}
    };
    provider.on(filterAll, eventListener);
    log('Event stream started');
  } catch (e) { log(`Event stream error: ${e.message || e}`, 'err'); }
}

// --- Guided MVP Tour ---
function setTourStep(id, status) {
  const li = el(id);
  if (!li) return;
  li.classList.remove('active', 'done', 'error');
  if (status) li.classList.add(status);
}

function showTreatyRefFor(key) {
  const m = {
    connect: `
      <div><strong>Articles:</strong></div>
      <div>- On-Chain Governance Mandate — <em>Article 7(2)</em></div>
      <div>- Sovereign Chain (legal status, finality) — <em>Article 14</em></div>
    `,
    load: `
      <div><strong>Articles:</strong></div>
      <div>- On-Chain Governance Mandate — <em>Article 7(2)</em></div>
      <div>- Sovereign Chain (registry, records) — <em>Article 14</em></div>
    `,
    'propose-host': `
      <div><strong>Articles:</strong></div>
      <div>- Council decisions recorded on-chain — <em>Articles 7(2), 10</em></div>
      <div>- Host Country Agreements baseline — <em>Article 23</em> (MVP Host Agreement maps conceptually)</div>
    `,
    vote: `
      <div><strong>Articles:</strong></div>
      <div>- Co-Equal Chambers (State/Public) — <em>Article 7(1)</em></div>
      <div>- Decision-making and bicameral vote — <em>Article 10(3)</em></div>
    `,
    enact: `
      <div><strong>Articles:</strong></div>
      <div>- On-chain validity and finality — <em>Article 14</em></div>
      <div>- Mandate to record core acts — <em>Article 7(2)</em></div>
    `,
    'propose-llc': `
      <div><strong>Articles:</strong></div>
      <div>- CDA Entities (blockchain-native companies) — <em>Article 20</em></div>
      <div>- On-chain charter and legal recognition — <em>Articles 14, 20</em></div>
    `,
    'enact-llc': `
      <div><strong>Articles:</strong></div>
      <div>- Enactment recorded on-chain — <em>Article 14</em></div>
      <div>- CDA registration effective across Members — <em>Article 20</em></div>
    `,
    next: `
      <div><strong>Next modules:</strong></div>
      <div>- Sovereign Future Fund (SFF) — <em>Article 18</em></div>
      <div>- Independent Audit (OAG-AAI) — <em>Article 24</em></div>
      <div>- Transparency & PCI tracking — <em>Article 25</em></div>
    `
  };
  const target = el('treatyRef');
  if (target) target.innerHTML = m[key] || '';
}

async function runGuidedTour() {
  try {
    // Step: Connect wallet
    setTourStep('tour-connect', 'active');
    showTreatyRefFor('connect');
    try { await connectWallet(); setTourStep('tour-connect', 'done'); } catch { setTourStep('tour-connect', 'error'); }

    // Step: Load addresses
    setTourStep('tour-load', 'active');
    showTreatyRefFor('load');
    try { await loadAddressesJson(); setTourStep('tour-load', 'done'); }
    catch (e) { try { loadAddrs(); setTourStep('tour-load', 'done'); log('addresses.json not found; using saved addresses', 'warn'); } catch { setTourStep('tour-load', 'error'); } }

    const p = await getProtocol();

    // Step: Propose Host Agreement
    setTourStep('tour-propose-host', 'active');
    showTreatyRefFor('propose-host');
    const hostText = 'Host Agreement v0';
    el('docHashInput').value = hostText;
    let hostId = null;
    try {
      const pType = PTYPES.REGISTER_HOST_AGREEMENT;
      const data = ethers.utils.defaultAbiCoder.encode(['bytes32'], [toBytes32(hostText)]);
      hostId = await p.callStatic.propose(pType, data);
      const tx = await p.propose(pType, data); log(`Tour: propose HOST tx: ${tx.hash}`);
      await tx.wait(); setTourStep('tour-propose-host', 'done');
    } catch (e) { setTourStep('tour-propose-host', 'error'); throw e; }

    // Step: Vote (State + Public)
    setTourStep('tour-vote', 'active');
    showTreatyRefFor('vote');
    try {
      await (await p.voteState(hostId, true)).wait();
      await (await p.votePublic(hostId, true, 1)).wait();
      setTourStep('tour-vote', 'done');
    } catch (e) { setTourStep('tour-vote', 'error'); throw e; }

    // Step: Enact
    setTourStep('tour-enact', 'active');
    showTreatyRefFor('enact');
    try { const tx = await p.enact(hostId); log(`Tour: enact HOST tx: ${tx.hash}`); await tx.wait(); setTourStep('tour-enact', 'done'); } catch (e) { setTourStep('tour-enact', 'error'); throw e; }

    // Step: Propose LLC (CDA)
    setTourStep('tour-propose-llc', 'active');
    showTreatyRefFor('propose-llc');
    let llcId = null;
    try {
      const founder = toBytes32('Founder v0');
      const hostHash = toBytes32(hostText);
      const holdingVC = toBytes('vc');
      const controller = await (await getSigner()).getAddress();
      const saved = ls.get('aai_demo_addrs', {});
      const escrow = (el('escrowInput') && el('escrowInput').value.trim()) || saved.escrow || '';
      if (!escrow) throw new Error('Missing SFFEscrowVesting address. Load addresses.json or paste escrow.');
      const pType2 = PTYPES.CREATE_AAI_LLC;
      const data2 = ethers.utils.defaultAbiCoder.encode(['bytes32','bytes32','bytes','address','address'], [founder, hostHash, holdingVC, controller, escrow]);
      llcId = await p.callStatic.propose(pType2, data2);
      const tx2 = await p.propose(pType2, data2); log(`Tour: propose LLC tx: ${tx2.hash}`);
      await tx2.wait(); setTourStep('tour-propose-llc', 'done');
    } catch (e) { setTourStep('tour-propose-llc', 'error'); throw e; }

    // Step: Enact LLC (vote + enact)
    setTourStep('tour-enact-llc', 'active');
    try {
      await (await p.voteState(llcId, true)).wait();
      await (await p.votePublic(llcId, true, 1)).wait();
      const tx3 = await p.enact(llcId); log(`Tour: enact LLC tx: ${tx3.hash}`);
      await tx3.wait();
      setTourStep('tour-enact-llc', 'done');
    } catch (e) { setTourStep('tour-enact-llc', 'error'); throw e; }

    // Step: Next modules
    setTourStep('tour-next', 'active');
    showTreatyRefFor('next');
    setTourStep('tour-next', 'done');

    await refreshProposals();
    log('Guided MVP Tour complete');
  } catch (e) {
    log(`Guided tour error: ${e.message || e}`, 'err');
  }
}

// --- Init ---
async function initUI() {
  try {
    const net = ls.get('aai_demo_network', { rpcUrl: 'http://127.0.0.1:8545', chainId: 31337 });
    el('rpcUrl').value = net.rpcUrl;
    el('chainId').value = net.chainId;

    const addrs = ls.get('aai_demo_addrs', {});
    if (addrs.protocol) el('addr-protocol').value = addrs.protocol;
    if (addrs.registry) el('addr-registry').value = addrs.registry;
    if (addrs.factory) el('addr-factory').value = addrs.factory;

    // Bind actions
    el('btn-connect').onclick = connectWallet;
    el('btn-save-network').onclick = saveNetwork;
    const sw = el('btn-switch-network'); if (sw) sw.onclick = switchToLocalChain;
    el('btn-save-addrs').onclick = saveAddrs;
    el('btn-load-addrs').onclick = loadAddrs;
    el('btn-load-json').onclick = async () => { try { await loadAddressesJson(); } catch (e) { log(`Failed to load addresses.json: ${e.message || e}`, 'err'); } };

    el('btn-refresh-thresholds').onclick = refreshThresholds;
    el('btn-set-thresholds').onclick = setThresholds;

    el('btn-propose-host').onclick = proposeHost;
    el('btn-propose-llc').onclick = proposeLLC;

    el('btn-refresh-proposals').onclick = refreshProposals;
    el('showCount').onchange = refreshProposals;
    const tourBtn = el('btn-run-tour'); if (tourBtn) tourBtn.onclick = runGuidedTour;

    attachTableHandlers();

    await getProvider();
    await refreshThresholds();
    await refreshProposals();
    await startEventStream();

    log('Governance UI ready');
  } catch (e) { log(`Init error: ${e.message || e}`, 'err'); }
}

window.addEventListener('DOMContentLoaded', initUI);
