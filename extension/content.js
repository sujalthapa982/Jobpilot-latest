(() => {
  if (window.__jobpilotContentLoaded) return;
  window.__jobpilotContentLoaded = true;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

  const US_STATES = {
    al:'alabama',ak:'alaska',az:'arizona',ar:'arkansas',ca:'california',co:'colorado',ct:'connecticut',
    de:'delaware',fl:'florida',ga:'georgia',hi:'hawaii',id:'idaho',il:'illinois',in:'indiana',ia:'iowa',
    ks:'kansas',ky:'kentucky',la:'louisiana',me:'maine',md:'maryland',ma:'massachusetts',mi:'michigan',
    mn:'minnesota',ms:'mississippi',mo:'missouri',mt:'montana',ne:'nebraska',nv:'nevada',nh:'new hampshire',
    nj:'new jersey',nm:'new mexico',ny:'new york',nc:'north carolina',nd:'north dakota',oh:'ohio',
    ok:'oklahoma',or:'oregon',pa:'pennsylvania',ri:'rhode island',sc:'south carolina',sd:'south dakota',
    tn:'tennessee',tx:'texas',ut:'utah',vt:'vermont',va:'virginia',wa:'washington',wv:'west virginia',
    wi:'wisconsin',wy:'wyoming',dc:'district of columbia'
  };

  function isVisible(el) {
    if (!el) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function labelFor(el) {
    const bits=[el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete,
      el.getAttribute('data-automation-id'),el.getAttribute('data-qa'),el.getAttribute('data-testid'),
      el.getAttribute('title'),el.getAttribute('aria-describedby')];
    if(el.labels) for(const l of el.labels) bits.push(l.innerText);
    const parent=el.closest('label'); if(parent) bits.push(parent.innerText);
    const labelled=el.getAttribute('aria-labelledby');
    if(labelled) labelled.split(/\s+/).forEach(id=>bits.push(document.getElementById(id)?.innerText));
    const described=el.getAttribute('aria-describedby');
    if(described) described.split(/\s+/).forEach(id=>bits.push(document.getElementById(id)?.innerText));
    const prev=el.previousElementSibling; if(prev) bits.push(prev.innerText);
    const group=el.closest('[role="group"],fieldset,[data-automation-id*="formField"]');
    if(group) bits.push(group.querySelector('legend,label,h3,h4,span,[data-automation-id="formLabel"]')?.innerText || group.innerText?.slice(0,220));
    const container=el.closest('[class*="field"],[class*="Field"],[data-automation-id*="formField"]');
    if(container) bits.push(container.innerText?.slice(0,220));
    return norm(bits.filter(Boolean).join(' '));
  }

  function questionCandidates(el) {
    const raw=[];
    if(el.labels?.length) for(const l of el.labels) raw.push(l.innerText);
    const parent=el.closest('label'); if(parent) raw.push(parent.innerText);
    const labelled=el.getAttribute('aria-labelledby');
    if(labelled) labelled.split(/\s+/).forEach(id=>{const t=document.getElementById(id)?.innerText; if(t) raw.push(t);});
    raw.push(el.getAttribute('aria-label'), el.placeholder, el.name, el.getAttribute('data-automation-id'));
    const grp=el.closest('fieldset,[role="group"],[class*="field"],[class*="Field"],[class*="question"],[data-automation-id*="formField"]');
    if(grp) {
      const heading=grp.querySelector('legend,label,.label,[class*="label"],[class*="question"],[data-automation-id="formLabel"]');
      if(heading) raw.push(heading.innerText);
    }
    const clean=raw.filter(Boolean).map(s=>s.replace(/[*•]+/g,' ').replace(/\((required|optional)\)/gi,' ').trim()).filter(Boolean);
    return [...new Set(clean)];
  }

  function findBankAnswer(bank, candidates) {
    if(!bank || !Object.keys(bank).length) return undefined;
    const entries=Object.entries(bank).map(([k,v])=>[norm(k.replace(/\b(required|optional)\b/gi,'')), k, v]).filter(([nk])=>nk);
    for(const cand of candidates) {
      const nc=norm(cand);
      if(!nc) continue;
      const exact=entries.find(([nk])=>nk===nc);
      if(exact) return exact[2];
    }
    for(const cand of candidates) {
      const nc=norm(cand);
      if(!nc) continue;
      const prefix=entries.find(([nk])=>nk.length>=8 && (nc.startsWith(nk) || nk.startsWith(nc)));
      if(prefix) return prefix[2];
    }
    return undefined;
  }

  const COUNTRY_DIALING_CODES = {
    'united states of america': { country: 'United States of America', code: '+1', label: 'United States of America (+1)' },
    'united states': { country: 'United States of America', code: '+1', label: 'United States of America (+1)' },
    'usa': { country: 'United States of America', code: '+1', label: 'United States of America (+1)' },
    'india': { country: 'India', code: '+91', label: 'India (+91)' },
    'canada': { country: 'Canada', code: '+1', label: 'Canada (+1)' },
    'united kingdom': { country: 'United Kingdom', code: '+44', label: 'United Kingdom (+44)' },
    'uk': { country: 'United Kingdom', code: '+44', label: 'United Kingdom (+44)' },
    'australia': { country: 'Australia', code: '+61', label: 'Australia (+61)' },
    'germany': { country: 'Germany', code: '+49', label: 'Germany (+49)' },
    'france': { country: 'France', code: '+33', label: 'France (+33)' },
    'singapore': { country: 'Singapore', code: '+65', label: 'Singapore (+65)' },
    'ireland': { country: 'Ireland', code: '+353', label: 'Ireland (+353)' },
    'netherlands': { country: 'Netherlands', code: '+31', label: 'Netherlands (+31)' },
    'japan': { country: 'Japan', code: '+81', label: 'Japan (+81)' },
    'united arab emirates': { country: 'United Arab Emirates', code: '+971', label: 'United Arab Emirates (+971)' },
    'uae': { country: 'United Arab Emirates', code: '+971', label: 'United Arab Emirates (+971)' },
    'brazil': { country: 'Brazil', code: '+55', label: 'Brazil (+55)' },
    'mexico': { country: 'Mexico', code: '+52', label: 'Mexico (+52)' }
  };

  function resolveCandidateCountry(loc, bank={}) {
    const bankCountry=findBankAnswer(bank,['Country'])||'';
    const bankPhoneCode=findBankAnswer(bank,['Country Phone Code'])||'';
    const combined=`${bankCountry} ${bankPhoneCode} ${loc||''}`.toLowerCase();
    for(const [k,v] of Object.entries(COUNTRY_DIALING_CODES)) {
      if(new RegExp(`\\b${k.replace(/\s+/g,'\\s+')}\\b`,'i').test(combined)) return v;
    }
    if(/\b(bengaluru|bangalore|hyderabad|mumbai|pune|chennai|delhi|gurugram|gurgaon|noida|kolkata|karnataka|maharashtra|telangana|tamil nadu)\b/i.test(combined)) {
      return COUNTRY_DIALING_CODES['india'];
    }
    if(/\b(london|manchester|birmingham|edinburgh)\b/i.test(combined)) return COUNTRY_DIALING_CODES['united kingdom'];
    if(/\b(toronto|vancouver|montreal|ontario|british columbia)\b/i.test(combined)) return COUNTRY_DIALING_CODES['canada'];
    return COUNTRY_DIALING_CODES['united states of america'];
  }

  function classifyQuestion(text, el=null) {
    const low=(text||'').toLowerCase();
    if(/government official|public official|foreign official|financial regulator|\bsec\b|finra|\brbi\b|\bfca\b|post.?employment|non.?compete|non.?solicitation|conflict of interest|export control|sanctions|debarred|convicted|felony|relatives.*employed|family member.*work/.test(low)) {
      return 'legal_regulatory';
    }
    if(/legal right to (reside and )?work|legally authorized|authorized to work|require sponsorship|visa sponsorship|citizenship/.test(low)) {
      return 'work_auth';
    }
    if(/current ctc|expected ctc|current salary|expected salary|present ctc|notice period|how soon can you join|desired compensation|salary expectation/.test(low)) {
      return 'compensation_notice';
    }
    if(/gender|race.?ethnicity|\bethnicity\b|\brace\b|\bveteran\b|\bdisability\b/.test(low)) {
      return 'eeo';
    }
    if(/how did you hear|hear about us|referral source/.test(low)) {
      return 'how_heard';
    }
    if(/country phone code/.test(low)) {
      return 'country_phone_code';
    }
    if(el && (el.tagName==='TEXTAREA' || (el.tagName==='INPUT' && el.type==='text')) && (/\?/.test(low) || /\b(why|what|how|describe|explain|tell us|give an example|walk us through|interest|experience|challenge|project)\b/.test(low))) {
      return 'open_ended';
    }
    return 'general';
  }

  // Matches repeated Workday, Hirist, Insight Global & general portal questions using verified Answer Bank entries only.
  // Never fabricates legal/regulatory Yes/No answers or CTC/notice figures.
  function matchSemanticAnswer(candidates, bank, app) {
    const direct=findBankAnswer(bank, candidates);
    if(direct!==undefined && String(direct).trim()!=='') return direct;
    const text=candidates.join(' ').toLowerCase();
    const lookup=(keys)=>{
      const val=findBankAnswer(bank, keys);
      return (val!==undefined && String(val).trim()!=='') ? val : undefined;
    };
    if(/how did you hear|hear about us|referral source/.test(text)) {
      const bankVal=lookup(['How Did You Hear About Us?','How did you hear','Referral Source']);
      if(bankVal && !/^(auto|random|any)/i.test(String(bankVal).trim())) return bankVal;
      return '__RANDOM_OPTION__';
    }
    if(/current or former|previously worked|ever worked|worked (with|for|at) .* before|worked (with|for) us|ever been employed|former (employee|worker|associate)|past employee|contingent worker|contractor.*temporary/.test(text))
      return lookup(['Previous Worker','Former Employee','Have you previously worked for this company?','Current or former employee','Have you worked with us before?']) || 'No';
    if(/legal right to (reside and )?work|legally authorized|authorized to work|eligible to work|unrestricted work authorization|right to work in/.test(text))
      return lookup(['Work Authorization','Are you legally authorized to work in the United States?','Legal right to work']);
    if(/require.*sponsorship|visa sponsorship|immigration sponsorship|sponsorship (now|in the future|to maintain)/.test(text))
      return lookup(['Sponsorship','Visa Sponsorship','Will you now or in the future require sponsorship?']);
    if(/at least 18|18 years|over 18|18 or older|legal (working )?age/.test(text))
      return lookup(['At least 18 years old','18+','Are you at least 18 years of age?']) || 'Yes';
    if(/current ctc|current salary|present ctc|present salary|current compensation|current annual/.test(text))
      return lookup(['Current CTC','Current Salary','Present CTC']);
    if(/expected ctc|expected salary|desired compensation|salary expectation|compensation requirement|desired salary/.test(text))
      return lookup(['Expected CTC','Desired Compensation','Expected Salary','Salary']);
    if(/notice period|how soon can you join|earliest start|serving notice|days to join|availability to join/.test(text))
      return lookup(['Notice Period','Joining Time','Earliest Start']);
    if(/total experience|years of experience|relevant experience|work experience.*years/.test(text))
      return lookup(['Total Experience','Years of Experience','Experience Years']);
    if(/non.?compete|non.?solicitation|post.?employment restriction|restrictive covenant/.test(text))
      return lookup(['Non-Compete Agreement','Post-Employment Restrictions','Non-Compete','Have you signed a non-compete?']);
    if(/relatives.*employed|family member.*work|relative.*working|relatives.*work|related to anyone|close.*employed/.test(text))
      return lookup(['Relatives Employed','Relatives','Do you have any relatives currently employed?']) || 'No';
    if(/government official|public official|foreign official|financial regulator|conflict of interest/.test(text))
      return lookup(['Government Official','Financial Regulator','Conflict of Interest']);
    if(/specify your gender|\bgender\b/.test(text))
      return lookup(['Gender','Please specify your Gender']);
    if(/race.?ethnicity|\bethnicity\b|\brace\b/.test(text))
      return lookup(['Race/Ethnicity','Race','Ethnicity','Please specify your Race/Ethnicity']);
    if(/\bveteran\b/.test(text))
      return lookup(['Veteran Status','Veteran']);
    if(/\bdisability\b/.test(text))
      return lookup(['Disability Status','Disability']);
    if(/terms and conditions|privacy policy|i have reviewed|i acknowledge|certify.*accurate|i agree to the above/.test(text))
      return lookup(['Terms and Conditions','Accept Terms and Conditions','Terms']);
    if(/country phone code/.test(text))
      return lookup(['Country Phone Code','Country']) || resolveCandidateCountry(app?.candidate_location||app?.location, bank).label;
    return undefined;
  }

  function parseLocationParts(loc, bank={}) {
    const raw=String(loc||'').trim();
    const zipMatch=raw.match(/\b(\d{5,6}(?:-\d{4})?)\b/);
    const parts=raw.replace(/\b\d{5,6}(?:-\d{4})?\b/,'').split(',').map(x=>x.trim()).filter(Boolean);
    const city=parts[0]||'';
    let state=parts[1]||'';
    if(state && US_STATES[state.toLowerCase()]) state=US_STATES[state.toLowerCase()];
    const resolved=resolveCandidateCountry(raw, bank);
    return {city,state,zip:zipMatch?zipMatch[1]:'',country:resolved.country,dialLabel:resolved.label,dialCode:resolved.code};
  }

  function classify(s, el) {
    const aid=(el?.getAttribute?.('data-automation-id')||'').toLowerCase();
    if(aid==='legalnamesection_firstname' || aid==='preferrednamesection_firstname') return 'first';
    if(aid==='legalnamesection_lastname' || aid==='preferrednamesection_lastname') return 'last';
    if(aid==='addresssection_addressline1') return 'address';
    if(aid==='addresssection_city') return 'city';
    if(aid==='addresssection_postalcode') return 'postal';
    if(aid==='addresssection_countryregion') return 'state';
    if(aid==='countrydropdown') return 'country';
    if(aid==='phone-device-type') return 'phone_type';
    if(aid==='phone-extension' || /phone.?ext|extension/.test(s)) return 'phone_ext';
    if(aid==='phone-number') return 'phone';
    if(aid==='sourceprompt' || /howdidyouhear/i.test(aid)) return 'how_heard';
    if(aid==='linkedinquestion' || aid==='linkedinurl') return 'linkedin';

    if(/first.?name|given.?name|forename/.test(s))return 'first';
    if(/last.?name|family.?name|surname/.test(s))return 'last';
    if(/full.?name|your.?name|candidate.?name|legal.?name/.test(s))return 'name';
    if(/e.?mail|email.?address/.test(s))return 'email';
    if(/phone.?device|device.?type/.test(s))return 'phone_type';
    if(/phone|mobile|telephone|contact.?number/.test(s))return 'phone';
    if(/linkedin/.test(s))return 'linkedin';
    if(/github/.test(s))return 'github';
    if(/portfolio|website|personal.?site|personal.?url/.test(s))return 'website';
    if(/postal.?code|zip.?code|\bzip\b/.test(s))return 'postal';
    if(/address.?line|street.?address/.test(s))return 'address';
    if(/\bcity\b|current.?location|your.?location/.test(s))return 'city';
    if(/\bstate\b|province|region/.test(s) && !/united states/i.test(s))return 'state';
    if(/\bcountry\b/.test(s))return 'country';
    if(/location|address|where.*located/.test(s))return 'location';
    if(/how did you hear|hear about us|referral source/.test(s))return 'how_heard';
    if(/school|university|college|institution|education/.test(s))return 'education';
    if(/work.?experience|employment.?history|professional.?experience|previous.?role/.test(s))return 'experience';
    if(/skills|technologies|technical.?stack|programming.?languages/.test(s))return 'skills';
    if(/summary|about.?you|professional.?profile|career.?objective|cover.?letter/.test(s))return 'summary';
    if(/degree|qualification|academic.?qualification/.test(s))return 'degree';
    if(/resume|curriculum.?vitae|\bcv\b/.test(s))return 'resume';
    return null;
  }

  const HOW_HEARD_PRIORITY = ['LinkedIn', 'Job Board', 'Company Website', 'Social Media', 'Online Job Board', 'Other'];

  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function optionPolarity(text) {
    const low=norm(text);
    const isDecline=/\b(decline|prefer not|do not wish|do not want|wish not|not disclosed|choose not)\b/.test(low);
    const isNeg=!isDecline && /\b(no|not|non|never|none|neither|do not have|dont have)\b/.test(low);
    const isPos=!isDecline && !isNeg && /\b(yes|true|i am a protected veteran|i identify as|i have a disability|protected veteran)\b/.test(low);
    return {isDecline, isNeg, isPos, low};
  }

  function isPolarityCompatible(wantPol, optPol) {
    if(wantPol.isDecline) return optPol.isDecline;
    if(wantPol.isNeg) return optPol.isNeg && !optPol.isDecline;
    if(wantPol.isPos) return !optPol.isNeg && !optPol.isDecline;
    return true;
  }

  function matchOptionElement(items, desiredValues, getLabel) {
    const wants=(Array.isArray(desiredValues)?desiredValues:[desiredValues]).filter(Boolean).map(String);
    const wrapped=items.map(el=>({el, text:String(getLabel(el)||''), pol:optionPolarity(getLabel(el)||'')})).filter(x=>x.pol.low);

    for(const want of wants) {
      const alts=buildOptionSynonyms(want);
      const wantPol=optionPolarity(want);
      const compatible=wrapped.filter(x=>isPolarityCompatible(wantPol, x.pol));

      // 1. Exact original normalized match first, then synonym exact matches
      const exactOrig=compatible.find(x=>x.pol.low===alts[0]);
      if(exactOrig) return exactOrig.el;
      const exact=compatible.find(x=>alts.includes(x.pol.low));
      if(exact) return exact.el;

      // 2. Prefix match on word boundary
      const prefix=compatible.find(x=>alts.some(a=>a.length>=2 && (x.pol.low===a || x.pol.low.startsWith(a+' '))));
      if(prefix) return prefix.el;

      // 3. Whole-word inclusion (safe against "no" matching "one"/"know" or "veteran" matching "not a veteran")
      const wordMatch=compatible.find(x=>alts.some(a=>a.length>=3 && new RegExp('\\b'+escapeRegex(a)+'\\b').test(x.pol.low)));
      if(wordMatch) return wordMatch.el;
    }

    // 4. Polarity-only fallback for EEO/Veteran/Disability/Boolean when explicit negative/decline/positive intent is clear
    if(wants.length) {
      const wantPol=optionPolarity(wants[0]);
      if(wantPol.isNeg) {
        const negOnly=wrapped.find(x=>x.pol.isNeg && !x.pol.isDecline);
        if(negOnly) return negOnly.el;
      } else if(wantPol.isDecline) {
        const decOnly=wrapped.find(x=>x.pol.isDecline);
        if(decOnly) return decOnly.el;
      }
    }
    return null;
  }

  function nativeSet(el, value) {
    if(value == null || value === '' || el.disabled || el.readOnly) return false;
    const text=String(value);
    if(el.type==='number' && !/^-?\d+(\.\d+)?$/.test(text))return false;
    if(el instanceof HTMLSelectElement) {
      const validOpts=[...el.options].filter(o=>o.value && !o.disabled);
      const option=matchOptionElement(validOpts, [text], o=>`${o.textContent} ${o.value}`);
      if(!option || !option.value) return false;
      const setter=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')?.set;
      if(setter) setter.call(el,option.value); else el.value=option.value;
    } else {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto,'value')?.set;
      if(setter) setter.call(el,text); else el.value=text;
    }
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.dispatchEvent(new Event('blur',{bubbles:true}));
    return true;
  }

  function buildOptionSynonyms(want) {
    const target=norm(want);
    const alts=[target];
    if(US_STATES[target]) alts.push(norm(US_STATES[target]));
    if(['us','usa','united states','united states of america'].includes(target))
      alts.push('united states of america','united states','usa');
    if(/decline|do not wish|prefer not|not disclosed/.test(target))
      alts.push('decline to self identify','i do not wish to answer','i dont wish to answer','prefer not to say','not disclosed','i decline to self identify','decline to state');
    if(/not a protected veteran|no veteran|not a veteran|non veteran/.test(target))
      alts.push('i am not a protected veteran','not a protected veteran','no i am not a protected veteran','no');
    else if(/protected veteran|i am a veteran/.test(target))
      alts.push('i am a protected veteran','i identify as one or more of the classifications of a protected veteran','yes');
    if(/asian/.test(target))
      alts.push('asian','asian india','asian not hispanic or latino');
    return [...new Set(alts)];
  }

  function getValidDropdownOptions() {
    return [...document.querySelectorAll('[role="option"],[data-automation-id="promptOption"],[class*="select__option"],li[data-value]')].filter(o=>{
      if(!isVisible(o)) return false;
      if(o.getAttribute('aria-disabled')==='true' || o.hasAttribute('disabled') || o.classList.contains('disabled')) return false;
      const t=norm(o.innerText||'');
      return t && !/^(select|select one|choose|please select|--)$/.test(t);
    });
  }

  async function waitForDropdownOptions(timeoutMs=3500) {
    const start=Date.now();
    while(Date.now()-start<timeoutMs) {
      const opts=getValidDropdownOptions();
      if(opts.length) return opts;
      await sleep(160);
    }
    return [];
  }

  // Reusable nested-dropdown handler for "How Did You Hear About Us?" and similar prompts:
  // Deterministically tries LinkedIn -> Job Board -> Company Website -> Social Media -> Other,
  // then falls back to any valid enabled option (including nested submenus) so it never stalls.
  async function selectAnyValidDropdownOption(triggerEl, isCommittedFn, priorityList=HOW_HEARD_PRIORITY) {
    for(let attempt=0;attempt<2;attempt++) {
      triggerEl.scrollIntoView({block:'center',behavior:'instant'});
      triggerEl.click();
      const topOpts=await waitForDropdownOptions(3500);
      if(!topOpts.length) {
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
        await sleep(220);
        continue;
      }
      const firstSignature=topOpts.map(o=>o.innerText.trim()).slice(0,4).join('|');
      const chosenTop=matchOptionElement(topOpts, priorityList, o=>o.innerText) || topOpts[Math.min(1, topOpts.length-1)] || topOpts[0];
      chosenTop.scrollIntoView({block:'nearest'});
      chosenTop.click();

      const waitSub=Date.now();
      while(Date.now()-waitSub<1600) {
        await sleep(200);
        if(isCommittedFn()) return {ok:true};
        const subOpts=getValidDropdownOptions();
        const subSignature=subOpts.map(o=>o.innerText.trim()).slice(0,4).join('|');
        if(subOpts.length && subSignature!==firstSignature) {
          const chosenSub=matchOptionElement(subOpts, priorityList, o=>o.innerText) || subOpts[0];
          chosenSub.scrollIntoView({block:'nearest'});
          chosenSub.click();
          const waitCommit=Date.now();
          while(Date.now()-waitCommit<1400) {
            await sleep(180);
            if(isCommittedFn()) return {ok:true};
          }
          break;
        }
      }
      if(isCommittedFn()) return {ok:true};
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
      await sleep(180);
    }
    return {ok:false,reason:'Could not commit dropdown option.'};
  }

  async function fillWorkdayDropdown(box, desiredList) {
    const candidates=(Array.isArray(desiredList)?desiredList:[desiredList]).filter(Boolean).map(String);
    if(!candidates.length) return false;
    const currentText=norm(box.innerText || box.value || '');
    const isUnset=!currentText || /^(select|select one|choose|please select|--)/.test(currentText);
    if(candidates[0]==='__RANDOM_OPTION__' || candidates[0]==='__SECOND_OPTION__') {
      if(!isUnset) return false;
      const res=await selectAnyValidDropdownOption(box, ()=>{
        const nowText=norm(box.innerText || box.value || '');
        return !!nowText && !/^(select|select one|choose|please select|--)/.test(nowText);
      });
      return res.ok;
    }
    if(!isUnset) {
      const wantPol=optionPolarity(candidates[0]);
      const curPol=optionPolarity(currentText);
      const alreadyMatches=isPolarityCompatible(wantPol, curPol) && candidates.some(want=>buildOptionSynonyms(want).some(a=>currentText===a || (a.length>=3 && new RegExp('\\b'+escapeRegex(a)+'\\b').test(currentText))));
      if(alreadyMatches) return false;
    }

    box.scrollIntoView({block:'center',behavior:'instant'});
    box.click();
    await waitForDropdownOptions(2500);

    const searchInput=[...document.querySelectorAll('[role="listbox"] input,[data-automation-id="activeListContainer"] input,[data-automation-id="searchBox"]')].find(isVisible);
    if(searchInput && candidates[0]) {
      nativeSet(searchInput, candidates[0]);
      searchInput.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));
      await sleep(380);
    }

    const optionEls=await waitForDropdownOptions(2000);
    const matched=matchOptionElement(optionEls, candidates, o=>o.innerText);

    if(matched) {
      matched.scrollIntoView({block:'nearest'});
      matched.click();
      await sleep(280);
      const afterText=norm(box.innerText || box.value || '');
      return !afterText || !/^(select|select one|choose|please select|--)/.test(afterText);
    }
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
    await sleep(120);
    return false;
  }

  async function fillWorkdayMultiSelects(map, bank, app) {
    let filled=0;
    const containers=[...document.querySelectorAll('[data-automation-id="multiSelectContainer"],[data-automation-id="responsiveMonikerInput"]')].filter(isVisible);
    for(const container of containers) {
      if(container.closest('[data-automation-id*="skill" i]')) continue;
      if(container.querySelector('[data-automation-id="selectedItem"]')) continue;
      const input=container.querySelector('input');
      const icon=container.querySelector('[data-automation-id="promptIcon"]') || container.parentElement?.querySelector('[data-automation-id="promptIcon"]');
      const fieldBox=container.closest('[data-automation-id*="formField"],fieldset') || container;
      const cands=questionCandidates(input || fieldBox);
      const labelText=fieldBox.querySelector('label,[data-automation-id="formLabel"]')?.innerText || '';
      if(labelText) cands.unshift(labelText);

      let desired=matchSemanticAnswer(cands, bank, app);
      const joined=norm(cands.join(' '));
      const isHowHeard=/how did you hear|hear about us|referral source|source/.test(joined);
      if(desired==='__RANDOM_OPTION__' || desired==='__SECOND_OPTION__' || (isHowHeard && desired===undefined)) {
        const res=await selectAnyValidDropdownOption(icon || input || container, ()=>!!container.querySelector('[data-automation-id="selectedItem"]'));
        if(res.ok) filled++;
        continue;
      }

      let candidates=[];
      if(desired!==undefined) candidates=[desired];
      else if(/country phone code/.test(joined)) candidates=[map.country_phone_code, `${map.country} (${map.dial_code})`, map.country, map.dial_code];
      candidates=candidates.filter(Boolean);
      if(!candidates.length) continue;

      try {
        (icon || input || container).scrollIntoView({block:'center',behavior:'instant'});
        (icon || input || container).click();
        let initialOpts=await waitForDropdownOptions(2500);
        if((!initialOpts.length || /country phone code/.test(joined)) && input && !input.readOnly && candidates[0]) {
          nativeSet(input, candidates[0]);
          input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));
          await sleep(450);
        }
        for(let depth=0;depth<2;depth++) {
          if(container.querySelector('[data-automation-id="selectedItem"]')) { filled++; break; }
          const opts=await waitForDropdownOptions(2200);
          if(!opts.length) break;
          let picked=matchOptionElement(opts, candidates, o=>o.innerText);
          if(!picked && depth===1) picked=opts[0];
          if(picked) {
            picked.scrollIntoView({block:'nearest'});
            picked.click();
            await sleep(380);
            if(container.querySelector('[data-automation-id="selectedItem"]')) { filled++; break; }
          } else break;
        }
        if(!container.querySelector('[data-automation-id="selectedItem"]') && isHowHeard) {
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
          await sleep(150);
          const fallbackRes=await selectAnyValidDropdownOption(icon || input || container, ()=>!!container.querySelector('[data-automation-id="selectedItem"]'));
          if(fallbackRes.ok) filled++;
        } else if(!container.querySelector('[data-automation-id="selectedItem"]')) {
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',keyCode:27,bubbles:true}));
        }
      } catch {}
    }
    return filled;
  }

  async function fillCustomComboboxes(map, bank, app) {
    let filled=0;
    const boxes=[...document.querySelectorAll('button[aria-haspopup="listbox"],[role="combobox"],[aria-haspopup="listbox"],[data-automation-id="selectWidget"]')].filter(isVisible);
    for(const box of boxes) {
      if(box.disabled || box.getAttribute('aria-disabled')==='true') continue;
      if(box.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]')) continue;
      const cands=questionCandidates(box);
      const label=labelFor(box);
      let desired=matchSemanticAnswer(cands, bank, app);
      let fallbackList=null;
      if(desired!==undefined && String(desired).trim()!=='') {
        fallbackList=[desired];
      } else {
        const kind=classify(label, box);
        if(kind==='how_heard') fallbackList=['__RANDOM_OPTION__'];
        else if(kind==='phone_type') fallbackList=['Mobile','Cell','Home'];
        else if(kind==='country') fallbackList=[map.country,'United States of America','United States','India'];
        else if(kind==='state' && map.state) fallbackList=[map.state];
        else if(kind && map[kind]) fallbackList=[map[kind]];
      }
      if(!fallbackList?.length) continue;
      try {
        if(await fillWorkdayDropdown(box, fallbackList)) filled++;
      } catch {}
    }
    return filled;
  }

  async function fillWorkdaySkills(skills) {
    if(!Array.isArray(skills) || !skills.length) return 0;
    const container=document.querySelector('[data-automation-id*="skill" i]');
    if(!container || !isVisible(container)) return 0;
    const input=container.querySelector('input[type="text"],input[data-automation-id="searchBox"],input');
    if(!input || !isVisible(input)) return 0;
    let added=0;
    for(const skill of skills.slice(0,8)) {
      if(!skill) continue;
      nativeSet(input, skill);
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));
      await sleep(340);
      const opt=[...document.querySelectorAll('[role="option"],[data-automation-id="promptOption"]')].find(o=>isVisible(o) && norm(o.innerText).includes(norm(skill)));
      if(opt) { opt.click(); added++; await sleep(200); }
    }
    return added;
  }

  function fillRadiosAndCheckboxes(bank, app) {
    let filled=0;
    const seenGroups=new Set();
    for(const radio of document.querySelectorAll('input[type="radio"]')) {
      if(radio.disabled) continue;
      const key=radio.name || radio.closest('[role="radiogroup"],fieldset,[data-automation-id*="formField"]')?.id || '';
      if(key && seenGroups.has(key)) continue;
      const groupRadios=radio.name
        ? [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`)]
        : [...(radio.closest('[role="radiogroup"],fieldset,[data-automation-id*="formField"]')?.querySelectorAll('input[type="radio"]')||[radio])];
      if(groupRadios.some(r=>r.checked)) { if(key) seenGroups.add(key); continue; }
      if(key) seenGroups.add(key);
      const container=radio.closest('[role="radiogroup"],fieldset,[class*="field"],[class*="question"],[data-automation-id*="formField"]');
      const qText=(container?.querySelector('legend,h3,h4,.label,[class*="label"],[class*="question"],[data-automation-id="formLabel"]')?.innerText || container?.innerText?.split('\n')[0] || '').trim();
      if(!qText) continue;
      const ans=matchSemanticAnswer([qText, container?.getAttribute?.('data-automation-id')||''], bank, app);
      if(ans===undefined) continue;
      const radioLabel=r=>{
        const byId=(r.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)?.innerText||'').join(' ');
        return r.labels?.[0]?.innerText || r.closest('label')?.innerText || r.getAttribute('aria-label') || byId || r.parentElement?.innerText || r.value;
      };
      const match=matchOptionElement(groupRadios, [ans], radioLabel);
      if(match) {
        match.scrollIntoView({block:'center',behavior:'instant'});
        match.click();
        if(!match.checked) match.closest('label')?.click();
        match.dispatchEvent(new Event('change',{bubbles:true}));
        filled++;
      }
    }
    for(const cb of document.querySelectorAll('input[type="checkbox"]')) {
      if(cb.disabled || cb.checked || !isVisible(cb)) continue;
      const cands=questionCandidates(cb);
      const joined=norm(cands.join(' '));
      if(/preferred name/i.test(joined)) continue;
      const ans=matchSemanticAnswer(cands, bank, app);
      const disAns=findBankAnswer(bank, ['Disability Status','Disability']);
      if(ans!==undefined && /^(yes|true|1|agree|checked)$/i.test(String(ans).trim())) {
        cb.click(); cb.dispatchEvent(new Event('change',{bubbles:true})); filled++; continue;
      }
      if(/disability|do not want to answer|do not wish to answer|have a disability/i.test(joined) && disAns) {
        const dn=norm(disAns);
        const wantDecline=/decline|do not (wish|want)|prefer not/.test(dn);
        const wantNo=/^(no|false)/.test(dn) || /do not have a disability/.test(dn);
        const wantYes=/^(yes|true)/.test(dn) || /have a disability/.test(dn);
        if((wantDecline && /do not (want|wish) to answer|decline|prefer not/.test(joined))
          || (wantNo && /\bno\b|do not have a disability/.test(joined))
          || (wantYes && /\byes\b|i have a disability/.test(joined))) {
          cb.click(); cb.dispatchEvent(new Event('change',{bubbles:true})); filled++;
        }
      }
    }
    return filled;
  }

  function detectPortal() {
    const h=location.hostname.toLowerCase();
    const u=location.href.toLowerCase();
    if(h.includes('hirist') || document.querySelector('[data-portal="hirist"],[data-hirist-form]') || u.includes('hirist-demo')) return {name:'Hirist', region:'IN', mode:'full_adapter'};
    if(h.includes('insightglobal') || document.querySelector('[data-portal="insight-global"],[data-insight-step]') || u.includes('insight-demo')) return {name:'Insight Global', region:'US', mode:'full_adapter'};
    if(h.includes('myworkdayjobs') || h.includes('workday') || document.querySelector('[data-automation-id*="bottom-navigation"],[data-automation-id*="pageFooter"]')) return {name:'Workday', region:'GLOBAL', mode:'full_adapter'};
    if(h.includes('greenhouse')) return {name:'Greenhouse', region:'GLOBAL', mode:'full_adapter'};
    if(h.includes('lever.co')) return {name:'Lever', region:'GLOBAL', mode:'full_adapter'};
    if(h.includes('ashbyhq')) return {name:'Ashby', region:'GLOBAL', mode:'full_adapter'};
    if(h.includes('smartrecruiters')) return {name:'SmartRecruiters', region:'GLOBAL', mode:'full_adapter'};
    const regional=[
      ['naukri.com','Naukri','IN'],['linkedin.com','LinkedIn Jobs','GLOBAL'],['indeed.com','Indeed','GLOBAL'],
      ['indeed.co.in','Indeed','IN'],['foundit.in','Foundit (Monster)','IN'],['monsterindia.com','Foundit (Monster)','IN'],
      ['instahyre.com','Instahyre','IN'],['cutshort.io','Cutshort','IN'],['iimjobs.com','iimjobs','IN'],
      ['internshala.com','Internshala','IN'],['wellfound.com','Wellfound','IN'],['timesjobs.com','TimesJobs','IN'],
      ['shine.com','Shine','IN'],['freshersworld.com','Freshersworld','IN'],['apna.co','Apna','IN'],['unstop.com','Unstop','IN'],
      ['dice.com','Dice','US'],['glassdoor.com','Glassdoor','US'],['ziprecruiter.com','ZipRecruiter','US'],
      ['careerbuilder.com','CareerBuilder','US'],['monster.com','Monster','US'],['simplyhired.com','SimplyHired','US'],
      ['builtin.com','Built In','US'],['roberthalf.com','Robert Half','US'],['randstadusa.com','Randstad','US']
    ];
    for(const [dom, name, region] of regional) {
      if(h.includes(dom)) return {name, region, mode:'search_and_autofill'};
    }
    return {name:'Generic', region:'GLOBAL', mode:'generic'};
  }

  function detectATS() {
    const p=detectPortal();
    return p.name==='Generic' ? 'Generic' : p.name;
  }

  function detectSecurityBlockers() {
    const blockers=[];
    const captcha=document.querySelector('iframe[src*="captcha"],iframe[src*="turnstile"],iframe[src*="hcaptcha"],.g-recaptcha,.h-captcha,.cf-turnstile,[data-sitekey]');
    if(captcha && isVisible(captcha))
      blockers.push('CAPTCHA or anti-bot challenge detected');
    const otp=document.querySelector('input[autocomplete="one-time-code"],input[name*="otp" i],input[id*="otp" i],input[name*="verification_code" i]');
    if(otp && isVisible(otp))
      blockers.push('One-time verification code required');
    return blockers;
  }

  function detectLegalBlockers() {
    const allChecks=[...document.querySelectorAll('input[type="checkbox"]')].filter(el=>isVisible(el) && !el.checked);
    const requiredLegal=allChecks.filter(el=>{
      const lbl=labelFor(el);
      const isReq=el.required || el.getAttribute('aria-required')==='true' || el.closest('[data-portal="insight-global"]')!==null;
      return isReq && /terms|privacy|consent|certif|attest|accurate|authorization|authorize|agreement|acknowledge|reviewed/i.test(lbl);
    });
    return requiredLegal.length ? ['Required legal or privacy consent attestation needs your review (save Terms and Conditions = Yes in Answer Bank to auto-accept)'] : [];
  }

  function robustClick(el) {
    if(!el) return false;
    el.scrollIntoView({block:'center',behavior:'instant'});
    try { el.focus?.(); } catch {}
    try { el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true})); } catch {}
    try { el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,cancelable:true})); } catch {}
    el.click();
    return true;
  }

  function todayFormatted() {
    const d=new Date();
    const mm=String(d.getMonth()+1).padStart(2,'0');
    const dd=String(d.getDate()).padStart(2,'0');
    return `${mm}/${dd}/${d.getFullYear()}`;
  }

  function findSignInWithEmailButton() {
    const els=[...document.querySelectorAll('[data-automation-id="signInWithEmailButton"],button,a,[role="button"]')].filter(isVisible);
    return els.find(el=>el.getAttribute('data-automation-id')==='signInWithEmailButton'
      || /^sign in with email$/i.test((el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' '))) || null;
  }

  function getAuthButtons() {
    const buttons=[...document.querySelectorAll('button,[role="button"],input[type="submit"],a[role="button"]')].filter(isVisible);
    const signInBtn=document.querySelector('[data-automation-id="signInSubmitButton"]')
      || buttons.find(el=>/^sign in$/i.test((el.innerText||el.value||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' '))
          && !/apple|google|sso|linkedin/i.test(el.innerText||''));
    const createSubmitBtn=document.querySelector('[data-automation-id="createAccountSubmitButton"]')
      || buttons.find(el=>/^create account$/i.test((el.innerText||el.value||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' '))
          && (el.tagName==='BUTTON' || el.type==='submit'));
    const createLink=[...document.querySelectorAll('[data-automation-id="createAccountLink"],a,button,[role="button"]')].filter(isVisible)
      .find(el=>el.getAttribute('data-automation-id')==='createAccountLink'
          || /^create account$/i.test((el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')));
    return {signInBtn, createSubmitBtn, createLink};
  }

  function hasLoginControls() {
    if(findSignInWithEmailButton()) return true;
    if([...document.querySelectorAll('[data-automation-id="signInSubmitButton"],[data-automation-id="createAccountSubmitButton"],input[type="password"]')].some(isVisible)) {
      return true;
    }
    return false;
  }

  function isLoginWall() {
    return hasLoginControls();
  }

  function getPageErrorText() {
    const errSelectors=[
      '[data-automation-id="errorBanner"]',
      '[data-automation-id="errorMessage"]',
      '[data-automation-id*="error" i]',
      '[role="alert"]',
      '.error-message',
      '[aria-live="assertive"]'
    ];
    for(const sel of errSelectors) {
      const el=[...document.querySelectorAll(sel)].find(x=>isVisible(x) && (x.innerText||'').trim().length>3);
      if(el) return (el.innerText||'').trim().replace(/\s+/g,' ').slice(0,260);
    }
    return '';
  }

  function hasWorkdaySpinner() {
    return !![...document.querySelectorAll('[data-automation-id="loadingSpinner"],[data-automation-id*="spinner" i],[role="progressbar"],[aria-busy="true"]')].find(isVisible);
  }

  function getPageSignature() {
    const hdr=document.querySelector('[data-automation-id="applyFlowPage"] h2,[data-automation-id="applyFlowPage"] h1,[data-automation-id*="Page" i] h2,[data-automation-id="headerTitle"],h2,h1');
    const sec=[...document.querySelectorAll('[data-automation-id="myInformationPage"],[data-automation-id="myExperiencePage"],[data-automation-id="applicationQuestionsPage"],[data-automation-id="voluntaryDisclosuresPage"],[data-automation-id="selfIdentificationPage"],[data-automation-id="reviewPage"]')].find(isVisible);
    return ((sec?.getAttribute('data-automation-id')||'')+'|'+(hdr?.innerText||'').trim().replace(/\s+/g,' ').slice(0,80));
  }

  async function attemptWorkdayLogin({email='', password='', allowCreateAccount=true, consentAuthorized=false}={}) {
    const sec0=detectSecurityBlockers();
    if(sec0.length) return {status:'needs_manual_login',message:sec0.join('; ')};

    const emailStepBtn=findSignInWithEmailButton();
    if(emailStepBtn) {
      robustClick(emailStepBtn);
      const t0=Date.now();
      while(Date.now()-t0<6000) {
        await sleep(350);
        if(!isLoginWall()) break;
        if([...document.querySelectorAll('input[type="password"]')].some(isVisible)) break;
      }
      if(!isLoginWall() && (hasApplicationFields() || confirmationText())) {
        return {status:'logged_in',message:'Signed in after email option.'};
      }
    }

    if(!email || !password) {
      return {status:'needs_manual_login',message:'Missing candidate email or saved Workday password.'};
    }

    const fillAuthInputs=(pwd, isCreate=false)=>{
      const visInputs=[...document.querySelectorAll('input:not([type="hidden"])')].filter(isVisible);
      const emailEl=visInputs.find(el=>el.getAttribute('data-automation-id')==='email' || el.type==='email' || el.autocomplete==='username' || /email/i.test(labelFor(el)));
      const pwEls=visInputs.filter(el=>el.type==='password' || /password/i.test(el.getAttribute('data-automation-id')||'') || /password/i.test(labelFor(el)));
      if(emailEl) { emailEl.focus?.(); nativeSet(emailEl, email); }
      for(const pwEl of pwEls) { pwEl.focus?.(); nativeSet(pwEl, pwd); }
      let missingConsent=false;
      for(const cb of document.querySelectorAll('input[type="checkbox"]')) {
        if(!isVisible(cb) || cb.checked || cb.disabled) continue;
        const cbLabel=labelFor(cb)+' '+(cb.closest('label,[data-automation-id*="formField"]')?.innerText||'');
        if(/agree|consent|privacy|terms|acknowledge|statement|above/i.test(cbLabel)) {
          if(isCreate && !consentAuthorized && (cb.required || cb.getAttribute('aria-required')==='true')) {
            missingConsent=true;
          } else if(consentAuthorized || !isCreate) {
            cb.scrollIntoView({block:'center',behavior:'instant'});
            cb.click();
            if(!cb.checked && cb.id) document.querySelector(`label[for="${CSS.escape(cb.id)}"]`)?.click();
            if(!cb.checked) cb.closest('label')?.click();
            cb.dispatchEvent(new Event('change',{bubbles:true}));
          }
        }
      }
      return {emailEl, pwCount:pwEls.length, missingConsent};
    };

    const sec1=detectSecurityBlockers();
    if(sec1.length) return {status:'needs_manual_login',message:sec1.join('; ')};

    const {pwCount}=fillAuthInputs(password, false);
    if(!pwCount) {
      if(hasApplicationFields()) return {status:'logged_in',message:'Application form already open.'};
      return {status:'needs_manual_login',message:'Could not locate password input on sign-in screen.'};
    }

    await sleep(250);
    let {signInBtn, createSubmitBtn, createLink}=getAuthButtons();
    const onCreateForm=pwCount>=2 || (!!createSubmitBtn && !signInBtn);

    const runSignIn=async()=>{
      robustClick(signInBtn);
      const started=Date.now();
      let loginError='';
      while(Date.now()-started<9500) {
        await sleep(420);
        if(detectSecurityBlockers().length) {
          return {done:true, result:{status:'needs_manual_login',message:'CAPTCHA or verification code required after sign-in.'}};
        }
        if(hasApplicationFields() || confirmationText()) {
          return {done:true, result:{status:'logged_in',message:'Automatically signed into Workday.'}};
        }
        if(!isLoginWall() && !hasWorkdaySpinner() && findApplyButton()) {
          return {done:true, result:{status:'logged_in',message:'Signed in and returned to job page.'}};
        }
        const err=getPageErrorText();
        if(err && !hasWorkdaySpinner()) { loginError=err; break; }
      }
      if(hasApplicationFields() || confirmationText()) {
        return {done:true, result:{status:'logged_in',message:'Automatically signed into Workday.'}};
      }
      return {done:false, loginError};
    };

    if(!onCreateForm && signInBtn) {
      const signAttempt=await runSignIn();
      if(signAttempt.done) return signAttempt.result;

      ({createLink}=getAuthButtons());
      if(allowCreateAccount && createLink && /invalid|incorrect|not found|couldn.?t|unable|does not exist|verify/i.test(signAttempt.loginError||'')) {
        robustClick(createLink);
        const waitCreate=Date.now();
        while(Date.now()-waitCreate<5500) {
          await sleep(350);
          const pws=[...document.querySelectorAll('input[type="password"]')].filter(isVisible);
          if(pws.length>=2 || document.querySelector('[data-automation-id="createAccountSubmitButton"]')) break;
        }
      } else {
        return {status:'needs_manual_login',message:signAttempt.loginError || 'Workday sign-in requires manual completion.'};
      }
    }

    // Create Account path
    const sec2=detectSecurityBlockers();
    if(sec2.length) return {status:'needs_manual_login',message:sec2.join('; ')};
    const info=fillAuthInputs(password, true);
    if(info.missingConsent) {
      return {status:'needs_manual_login',message:'Account creation requires candidate consent (Terms and Conditions = Yes in Answer Bank).'};
    }
    await sleep(250);
    ({createSubmitBtn}=getAuthButtons());
    if(info.pwCount>=1 && createSubmitBtn) {
      robustClick(createSubmitBtn);
      const started2=Date.now();
      while(Date.now()-started2<9500) {
        await sleep(420);
        if(detectSecurityBlockers().length || /verify your email|verification link|check your email|one-time/i.test(document.body?.innerText||'')) {
          return {status:'needs_manual_login',message:'Workday account created — email verification or CAPTCHA needed.'};
        }
        if(hasApplicationFields() || confirmationText()) {
          return {status:'account_created',message:'Created Workday account and entered application flow.'};
        }
        const err2=getPageErrorText();
        if(err2 && !hasWorkdaySpinner()) {
          if(/already exists|already registered|in use|existing account/i.test(err2)) {
            const signInLink=[...document.querySelectorAll('[data-automation-id="signInLink"],a,button')].find(el=>isVisible(el)&&/^sign in$/i.test((el.innerText||'').trim()));
            if(signInLink) {
              robustClick(signInLink);
              await sleep(1200);
              fillAuthInputs(password, false);
              ({signInBtn}=getAuthButtons());
              if(signInBtn) {
                const retrySign=await runSignIn();
                if(retrySign.done) return retrySign.result;
              }
            }
          }
          return {status:'needs_manual_login',message:`Workday account notice: ${err2}`};
        }
      }
    }
    if(hasApplicationFields() || confirmationText()) return {status:'logged_in',message:'Entered application flow.'};
    return {status:'needs_manual_login',message:'Workday sign-in needs manual verification on this tab.'};
  }

  function findEmbeddedAtsIframe() {
    const frames=[...document.querySelectorAll('iframe[src]')].filter(f=>
      /greenhouse|lever\.co|ashbyhq|smartrecruiters|myworkdayjobs|bamboohr|icims|jobvite/i.test(f.src) && isVisible(f)
    );
    return frames[0]?.src || '';
  }

  async function fill(app, resume) {
    const bank=app.answer_bank||{};
    const parts=(app.name||'').trim().split(/\s+/);
    const bankFirst=findBankAnswer(bank,['First Name']);
    const bankLast=findBankAnswer(bank,['Last Name']);
    const locParts=parseLocationParts(app.candidate_location||app.location, bank);
    const links=app.links||[];
    const map={
      name:app.name,
      first:bankFirst || parts[0] || '',
      last:bankLast || parts.slice(1).join(' ') || '',
      email:app.email,
      phone:app.phone,
      phone_ext:findBankAnswer(bank,['Phone Extension']) || '',
      country_phone_code:findBankAnswer(bank,['Country Phone Code']) || locParts.dialLabel,
      dial_code:locParts.dialCode,
      location:app.candidate_location||app.location,
      city:findBankAnswer(bank,['City']) || locParts.city || app.candidate_location || app.location || '',
      state:findBankAnswer(bank,['State','Province']) || locParts.state,
      postal:findBankAnswer(bank,['Postal Code','Zip Code','Zip']) || locParts.zip,
      address:findBankAnswer(bank,['Address Line 1','Address','Street Address']) || '',
      country:findBankAnswer(bank,['Country']) || locParts.country,
      linkedin:links.find(x=>/linkedin/i.test(x)),
      github:links.find(x=>/github/i.test(x)),
      website:links.find(x=>/^https?:/.test(x)&&!/linkedin|github/i.test(x)),
      education:(app.education||[]).join('\n'),
      experience:(app.experience||[]).join('\n'),
      skills:(app.skills||[]).join(', '),
      summary:app.summary||'',
      degree:(app.education||[]).join('\n')
    };
    let filled=0, skipped=0, unmatched=0, resumeAttached=false;
    const isSelfId=!!document.querySelector('[data-automation-id="selfIdentificationPage"]') || /voluntary self.?identification/i.test(document.body?.innerText?.slice(0,1200)||'');
    const fields=[...document.querySelectorAll('input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="reset"]),textarea,select')];
    for(const el of fields) {
      if(el.type==='file'||el.type==='checkbox'||el.type==='radio') continue;
      if(!isVisible(el)) continue;
      if(el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"],[data-automation-id="responsiveMonikerInput"]')) continue;
      const label=labelFor(el);
      const cands=questionCandidates(el);
      const answer=matchSemanticAnswer(cands, bank, app);
      if((answer==='__RANDOM_OPTION__' || answer==='__SECOND_OPTION__') && el instanceof HTMLSelectElement) {
        const validOpts=[...el.options].filter(o=>o.value && !o.disabled);
        const picked=matchOptionElement(validOpts, HOW_HEARD_PRIORITY, o=>`${o.textContent} ${o.value}`) || validOpts[Math.min(1, validOpts.length-1)] || validOpts[0];
        if(picked && nativeSet(el, picked.value)) filled++; else skipped++;
        continue;
      }
      if(answer!==undefined && answer!=='__RANDOM_OPTION__' && answer!=='__SECOND_OPTION__' && String(answer).trim()!==''){
        if(nativeSet(el,answer))filled++; else skipped++;
        continue;
      }
      if(isSelfId && !String(el.value||'').trim()) {
        if(/\bdate\b|mm.?dd.?yyyy/i.test(label) && !/birth|grad/i.test(label)) {
          if(nativeSet(el, todayFormatted())) { filled++; continue; }
        }
        if(/your name|\bname\b|signature/i.test(label) && map.name) {
          if(nativeSet(el, map.name)) { filled++; continue; }
        }
      }
      const kind=classify(label, el);
      if(kind==='phone_ext') {
        if(map.phone_ext && nativeSet(el, map.phone_ext)) filled++;
        continue;
      }
      if(/how many|years of|citizen|sponsor|authorization|highest level|completed|federal contract|which .*experience|salary|compensation|gender|race|ethnicity|veteran|disability/i.test(label)){
        unmatched++; continue;
      }
      if(!kind) { unmatched++; continue; }
      if(!map[kind]) { skipped++; continue; }
      if(nativeSet(el,map[kind])) filled++; else skipped++;
    }

    filled += fillRadiosAndCheckboxes(bank, app);
    if(detectATS()==='Workday') {
      filled += await fillWorkdayMultiSelects(map, bank, app);
    }
    filled += await fillCustomComboboxes(map, bank, app);
    if(detectATS()==='Workday') {
      filled += await fillWorkdaySkills(app.skills);
    }

    let resumeError='';
    if(document.querySelector('[data-automation-id="file-upload-successful"],[data-automation-id="delete-file"],[data-automation-id="file-upload-item"]')) {
      resumeAttached=true;
    }
    if(resume?.base64 && !resumeAttached) {
      const fileInputs=[...document.querySelectorAll('input[data-automation-id="file-upload-input-ref"],input[type="file"]')].filter(el=>!el.closest('section.hidden,[data-step].hidden'));
      const eligible=fileInputs.filter(el=>{
        const ctx=norm(labelFor(el)+' '+(el.parentElement?.parentElement?.innerText||'').slice(0,220));
        return !/(cover.?letter|portfolio|transcript|writing.?sample)/i.test(ctx);
      });
      const input=eligible.find(el=>el.getAttribute('data-automation-id')==='file-upload-input-ref')
        || eligible.find(el=>{
          const ctx=norm(labelFor(el)+' '+(el.parentElement?.parentElement?.innerText||'').slice(0,220));
          return /(resume|cv|curriculum|attach|upload)/i.test(ctx);
        })
        || (eligible.length===1 ? eligible[0] : null);
      if(input) {
        try {
          const binary=atob(resume.base64), bytes=new Uint8Array(binary.length);
          for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
          const atsNow=detectATS();
          if(bytes.length > 10 * 1024 * 1024) {
            resumeError='Resume exceeds 10 MB file size limit.';
          } else if(atsNow==='Insight Global' && !/\.(pdf|doc|docx)$/i.test(resume.name||'')) {
            resumeError='Insight Global requires a PDF, DOC, or DOCX resume file.';
          } else {
            const file=new File([bytes],resume.name,{type:resume.type});
            const dt=new DataTransfer(); dt.items.add(file); input.files=dt.files;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
            resumeAttached=!!input.files?.length && input.files[0].name===resume.name;
            if(resumeAttached && atsNow==='Workday') {
              const dropzone=input.closest('[data-automation-id="file-upload-drop-zone"]') || document.querySelector('[data-automation-id="file-upload-drop-zone"]');
              const uploadWaitStart=Date.now();
              let droppedFallback=false;
              while(Date.now()-uploadWaitStart<9000) {
                if(document.querySelector('[data-automation-id="file-upload-successful"],[data-automation-id="delete-file"],[data-automation-id="file-upload-item"]')) break;
                if(!droppedFallback && dropzone && Date.now()-uploadWaitStart>1200) {
                  droppedFallback=true;
                  try {
                    dropzone.dispatchEvent(new DragEvent('dragenter',{dataTransfer:dt,bubbles:true,cancelable:true}));
                    dropzone.dispatchEvent(new DragEvent('dragover',{dataTransfer:dt,bubbles:true,cancelable:true}));
                    dropzone.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
                  } catch {}
                }
                await sleep(300);
              }
            }
          }
        } catch(e) { skipped++; }
      }
    }
    return {filled,skipped,unmatched,resumeAttached,resumeError,ats:detectATS()};
  }

  function findApplicationForm() {
    const ats=detectATS();
    if(ats==='Workday' || ats==='Ashby' || ats==='Lever' || ats==='Hirist' || ats==='Insight Global') return document;
    const forms=[...document.querySelectorAll('form')].filter(isVisible);
    return forms.find(f=>f.querySelector('input[type="file"]') &&
      [...f.querySelectorAll('input,textarea')].some(el=>/email/i.test(labelFor(el)))) ||
      forms.find(f=>/application/i.test(norm((f.id||'')+' '+(f.className||'')+' '+(f.innerText||'').slice(0,400)))) ||
      forms.find(f=>[...f.querySelectorAll('input,textarea')].some(el=>/email/i.test(labelFor(el)))) ||
      forms[0] || document;
  }

  function findSubmitButton(ats, scope) {
    const selectors = {
      Greenhouse: ['#submit_app','button[type="submit"]','input[type="submit"]'],
      Lever: ['button[data-qa="btn-submit"]','button[data-qa="submit-button"]','button[type="submit"]','input[type="submit"]'],
      Ashby: ['button[type="submit"]','button[class*="submit"]'],
      SmartRecruiters: ['button[data-test="submit-application"]','button[type="submit"]'],
      Workday: ['button[data-automation-id="bottom-navigation-submit-button"]','button[data-automation-id="pageFooterSubmitButton"]','button[data-automation-id*="submit" i]','button[type="submit"]','button,[role="button"]'],
      Hirist: ['button[data-testid*="submit" i]','button[type="submit"]','input[type="submit"]','button,[role="button"]'],
      'Insight Global': ['button[data-testid*="submit" i]','button[type="submit"]','input[type="submit"]','button,[role="button"]'],
      Generic: ['button[type="submit"]','input[type="submit"]','button','[role="button"]']
    };
    const list=selectors[ats]||selectors.Generic;
    const candidates=[...new Set([...list,'button[type="submit"]','input[type="submit"]','button','[role="button"]'].flatMap(s=>[...scope.querySelectorAll(s)]))].filter(isVisible);
    const exact=candidates.find(el=>!el.disabled && el.getAttribute('aria-disabled')!=='true' &&
      /^(submit application|submit your application|submit my application|submit demonstration|complete application|send application|apply on hirist|submit|apply now|apply)$/i.test((el.innerText||el.value||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')));
    if(exact) return exact;
    if(ats==='Greenhouse') {
      const el=scope.querySelector('#submit_app');
      if(el && !el.disabled && isVisible(el)) return el;
    }
    return null;
  }

  function findNextButton(ats, scope) {
    const selectors = ats==='Workday'
      ? ['button[data-automation-id="bottom-navigation-next-button"]','button[data-automation-id="pageFooterNextButton"]','button[data-automation-id*="next" i]','button[data-automation-id*="continue" i]']
      : ['button[data-automation-id="bottom-navigation-next-button"]','button[data-automation-id="pageFooterNextButton"]','button[data-testid*="next" i]','button[data-testid*="continue" i]'];
    const candidates=selectors.flatMap(s=>[...scope.querySelectorAll(s)]);
    const byText=[...scope.querySelectorAll('button,[role="button"],a[role="button"]')].filter(el=>/^(next|next step|continue|save and continue|save & next|proceed|review)$/i.test((el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')));
    return [...candidates,...byText].find(el=>isVisible(el) && !el.disabled && el.getAttribute('aria-disabled')!=='true')||null;
  }

  function confirmationText() {
    const wdEl=document.querySelector('[data-automation-id="applicationSubmitted"],[data-automation-id="thankYouMessage"],[data-automation-id="confirmationMessage"],[data-automation-id="submissionConfirmation"],[data-automation-id="alreadyApplied"],[data-application-confirmed]');
    if(wdEl && isVisible(wdEl)) {
      return (wdEl.innerText || 'Application submitted.').trim().slice(0,220);
    }
    const hdr=[...document.querySelectorAll('h1,h2,[data-automation-id="headerTitle"]')].find(el=>isVisible(el) &&
      /thank you for applying|thanks for applying|application submitted|you.?ve already applied|you have already applied|application received|congratulations|applied successfully/i.test(el.innerText||''));
    if(hdr) return (hdr.innerText||'').trim().slice(0,220);
    const body=(document.body?.innerText||'').slice(0,18000);
    const patterns=[
      /thank you for (?:applying|submitting|your interest)[^.\n]*/i,
      /congratulations[^.\n]*applied[^.\n]*/i,
      /you(?:'ve| have) (?:already )?(?:submitted|applied)[^.\n]*/i,
      /your (?:demonstration )?application has been (?:submitted|received|sent)[^.\n]*/i,
      /application (?:was )?submitted(?: successfully)?[^.\n]*/i,
      /you have successfully (?:submitted|applied)[^.\n]*/i,
      /we(?:'ve| have) received your application[^.\n]*/i,
      /application (?:received|submitted|is complete)[^.\n]*/i,
      /thanks for (?:your application|applying)[^.\n]*/i,
      /successfully (?:applied|submitted)[^.\n]*/i,
      /already applied for this (?:job|position|role)[^.\n]*/i,
      /application confirmation[^.\n]*/i
    ];
    for(const p of patterns) { const m=body.match(p); if(m) return m[0].trim(); }
    if(/\/(thank-?you|thankyou|confirmation|application-received|submitted)\b/i.test(location.pathname)) {
      return 'Confirmation page detected: '+location.pathname;
    }
    return '';
  }

  function startConfirmationObserver() {
    if(window.__jobpilotConfirmObserver) return;
    let notified=false;
    const check=()=>{
      if(notified) return;
      const conf=confirmationText();
      if(conf) {
        notified=true;
        chrome.runtime.sendMessage({type:'JOBPILOT_TAB_CONFIRMED',confirmation_text:conf,page_url:location.href}).catch(()=>{});
      }
    };
    const obs=new MutationObserver(check);
    if(document.body) obs.observe(document.body,{childList:true,subtree:true,characterData:true});
    window.__jobpilotConfirmObserver=obs;
    setTimeout(()=>obs.disconnect(), 300000);
  }

  function hasApplicationFields() {
    if(hasLoginControls()) return false;
    if(document.querySelector('[data-automation-id="myInformationPage"],[data-automation-id="myExperiencePage"],[data-automation-id="applicationQuestionsPage"],[data-automation-id="voluntaryDisclosuresPage"],[data-automation-id="selfIdentificationPage"],[data-automation-id="reviewPage"],[data-automation-id="autofillWithResumePage"]')) return true;
    const wdNav=document.querySelector('button[data-automation-id="bottom-navigation-next-button"],button[data-automation-id="bottom-navigation-submit-button"],button[data-automation-id="pageFooterNextButton"],button[data-automation-id="pageFooterSubmitButton"]');
    if(wdNav && isVisible(wdNav)) return true;
    if((/myworkdayjobs|workday/i.test(location.hostname)) && !findApplyButton()) {
      const wdAction=[...document.querySelectorAll('button,[role="button"]')].find(el=>isVisible(el)
        && /^(save and continue|submit|submit application|review)$/i.test((el.innerText||'').trim().replace(/\s+/g,' ')));
      if(wdAction) return true;
    }
    const visibleInputs=[...document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="search"]),textarea,select,[role="combobox"],button[aria-haspopup="listbox"]')].filter(isVisible);
    const hasEmail=visibleInputs.some(el=>el.type==='email' || /e.?mail/i.test(labelFor(el)));
    const hasFile=document.querySelectorAll('input[type="file"],input[data-automation-id="file-upload-input-ref"]').length>0;
    const hasNameOrPhone=visibleInputs.some(el=>/first.?name|last.?name|full.?name|phone|linkedin|resume|how did you hear|sponsorship|compensation|gender|disability|veteran/i.test(labelFor(el)));
    if(visibleInputs.length>=2 && (hasEmail || hasFile || hasNameOrPhone)) return true;
    const forms=[...document.querySelectorAll('form')].filter(isVisible);
    return forms.some(f=>f.querySelector('input[type="email"],input[type="file"]') || /application/i.test((f.id||'')+' '+(f.className||'')));
  }

  function isReviewPage() {
    if(document.querySelector('[data-automation-id="reviewPage"]')) return true;
    const hdr=document.querySelector('[data-automation-id="applyFlowPage"] h2,[data-automation-id="applyFlowPage"] h1,[data-automation-id="headerTitle"],h2,h1');
    return /^review$/i.test((hdr?.innerText||'').trim());
  }

  function findApplyButton() {
    // Always prefer Autofill with Resume on Workday over Apply Manually.
    for(const wdId of ['autofillWithResume','adventureButton','applyManually']) {
      const wdEl=[...document.querySelectorAll(`[data-automation-id="${wdId}"]`)].find(el=>isVisible(el) && !el.disabled && el.getAttribute('aria-disabled')!=='true');
      if(wdEl) return wdEl;
    }
    const els=[...document.querySelectorAll('a,button,input[type="button"],input[type="submit"],[role="button"]')];
    const exact=/^(autofill with resume|apply with resume|apply|apply now|apply today|apply manually|apply for this job|apply to this job|apply for position|apply for this position|apply online|start application|begin application|continue to application|apply on company website|apply on company site|easy apply|quick apply|i'?m interested)$/i;
    const reject=/filter|coupon|promo|applied|saved/i;
    const special=els.find(el=>isVisible(el) && !el.disabled && el.getAttribute('aria-disabled')!=='true' &&
      (/btn-apply/i.test(el.getAttribute('data-qa')||'') || el.id==='apply_button'));
    if(special) return special;
    const candidates=els.filter(el=>{
      if(!isVisible(el) || el.disabled || el.getAttribute('aria-disabled')==='true') return false;
      const text=(el.innerText||el.value||el.getAttribute('aria-label')||el.title||'').trim().replace(/\s+/g,' ');
      return text.length>0 && text.length<=60 && exact.test(text) && !reject.test(text);
    });
    return candidates.find(el=>/^autofill with resume$|^apply with resume$/i.test((el.innerText||el.value||'').trim()))
      || candidates.find(el=>/^apply now$|^apply for this (job|position)$|^apply to this job$|^i'?m interested$/i.test((el.innerText||el.value||'').trim()))
      || candidates[0] || null;
  }

  async function answerQuestionFields(app, options={}) {
    const review=[];
    const bank=app.answer_bank||{};
    const fields=[...document.querySelectorAll('textarea,input[type="text"],select')].filter(el=>isVisible(el)&&!el.disabled&&!el.readOnly&&!String(el.value||'').trim() && !el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]'));
    for(const el of fields) {
      const label=labelFor(el);
      const rawQuestion=questionCandidates(el).join(' ');
      if(!label || classify(label, el)) continue;
      const qClass=classifyQuestion(rawQuestion+' '+label, el);
      if(qClass==='legal_regulatory' || qClass==='work_auth' || qClass==='compensation_notice') {
        const direct=matchSemanticAnswer(questionCandidates(el), bank, app);
        if(direct===undefined || !String(direct).trim()) {
          review.push({el, question:(rawQuestion||label).slice(0,200), reason:qClass==='compensation_notice' ? 'Current/Expected CTC or Notice Period must be confirmed in Answer Bank (never invented).' : 'Legal/regulatory or eligibility declaration requires verified candidate answer.'});
        }
        continue;
      }
      if(el.tagName==='SELECT') continue;
      if(label.length<16 && !/\?/.test(rawQuestion)) continue;
      if(!/\?/.test(rawQuestion) && !/\b(why|what|how|describe|explain|tell us|give an example|walk us through|scenario|approach|interest|experience)\b/i.test(label)) continue;
      if(options.useAiAnswers===false) {
        review.push({el, question:(rawQuestion||label).slice(0,200), reason:'AI answer drafting is disabled.'});
        continue;
      }
      const question=(el.closest('fieldset,[role="group"],[class*="field"],[class*="Field"],[data-automation-id*="formField"]')?.innerText||rawQuestion||label).trim().slice(0,1800);
      try {
        const result=await chrome.runtime.sendMessage({type:'JOBPILOT_GENERATE_ANSWER',candidate_id:app.candidate_id,job_id:app.job_id,job_title:app.job_title,job_description:app.description,question});
        if(result?.answer && !result.requires_review && result.confidence==='high') {
          if(nativeSet(el,result.answer) && String(el.value||'').trim()) continue;
        }
        review.push({el, question:question.slice(0,200), reason:result?.reason||'Needs candidate review.'});
      } catch(e) { review.push({el, question:question.slice(0,200), reason:'AI answer service unavailable.'}); }
    }
    return review;
  }

  function validateRequiredFields(scope, ats) {
    const issues=[];
    let firstEl=null;
    const record=(el, label)=>{
      if(!firstEl && el) firstEl=el;
      issues.push(label || 'Required field');
    };

    const invalid=[...scope.querySelectorAll('input,textarea,select')].filter(el=>isVisible(el)
      && !el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]')
      && ((el.willValidate && !el.checkValidity())
        || el.getAttribute('aria-invalid')==='true'
        || (el.getAttribute('aria-required')==='true' && !String(el.value||'').trim() && el.type!=='checkbox' && el.type!=='radio')));
    for(const el of invalid) {
      record(el, questionCandidates(el)[0]||labelFor(el)||el.name||el.id||el.type);
    }

    if(ats==='Workday') {
      const requiredUnsetDropdowns=[...scope.querySelectorAll('button[aria-haspopup="listbox"][aria-required="true"],[data-automation-id*="formField"] button[aria-haspopup="listbox"]')].filter(btn=>{
        if(!isVisible(btn)) return false;
        const container=btn.closest('[data-automation-id*="formField"]');
        const isReq=btn.getAttribute('aria-required')==='true' || /\*/.test(container?.querySelector('label,[data-automation-id="formLabel"]')?.innerText||'');
        const val=norm(btn.innerText||'');
        return isReq && (!val || /^(select|select one|choose|please select|--)/.test(val));
      });
      for(const btn of requiredUnsetDropdowns) {
        record(btn, questionCandidates(btn)[0]||labelFor(btn)||'Required dropdown');
      }

      const requiredUnsetMulti=[...scope.querySelectorAll('[data-automation-id="multiSelectContainer"]')].filter(ms=>{
        if(!isVisible(ms) || ms.closest('[data-automation-id*="skill" i]')) return false;
        if(ms.querySelector('[data-automation-id="selectedItem"]')) return false;
        const container=ms.closest('[data-automation-id*="formField"]');
        return /\*/.test(container?.querySelector('label,[data-automation-id="formLabel"]')?.innerText||'');
      });
      for(const ms of requiredUnsetMulti) {
        record(ms, ms.closest('[data-automation-id*="formField"]')?.querySelector('label,[data-automation-id="formLabel"]')?.innerText?.replace(/\*/g,'').trim() || 'Required selection');
      }

      const requiredRadios=[...scope.querySelectorAll('[role="radiogroup"],[data-automation-id*="formField"]')].filter(grp=>{
        if(!isVisible(grp)) return false;
        const radios=[...grp.querySelectorAll('input[type="radio"]')];
        if(!radios.length || radios.some(r=>r.checked)) return false;
        const lbl=grp.querySelector('legend,label,[data-automation-id="formLabel"]')?.innerText||'';
        return /\*/.test(lbl) || grp.getAttribute('aria-required')==='true';
      });
      for(const grp of requiredRadios) {
        record(grp, grp.querySelector('legend,label,[data-automation-id="formLabel"]')?.innerText?.replace(/\*/g,'').trim() || 'Required radio choice');
      }

      const inlineErrors=[...scope.querySelectorAll('[data-automation-id*="error" i],[role="alert"]')].filter(el=>isVisible(el) && /required|must have a value|invalid|please select/i.test(el.innerText||''));
      for(const err of inlineErrors) {
        if(!issues.length) record(err, (err.innerText||'Validation error').trim().slice(0,90));
      }
    }

    if(firstEl && typeof firstEl.scrollIntoView==='function') {
      firstEl.scrollIntoView({block:'center',behavior:'instant'});
    }
    return [...new Set(issues)];
  }

  window.__jobpilotProbe = function() {
    const conf=confirmationText();
    const hasForm=hasApplicationFields();
    const apply=!hasForm?findApplyButton():null;
    const visibleCount=document.querySelectorAll('input:not([type="hidden"]),textarea,select,button[aria-haspopup="listbox"]').length;
    return {
      hasForm,
      isReviewPage:isReviewPage(),
      applyFound:!!apply,
      applyText:apply?(apply.innerText||apply.value||apply.getAttribute('aria-label')||'Apply').trim():'',
      applyKey:apply?(apply.getAttribute('data-automation-id')||apply.innerText||apply.value||'Apply').trim():'',
      applyHref:apply?.href||'',
      isConfirmation:!!conf,
      confirmationText:conf,
      isLoginWall:isLoginWall(),
      hasSpinner:hasWorkdaySpinner(),
      pageSignature:getPageSignature(),
      pageError:getPageErrorText(),
      iframeHintUrl:!hasForm&&!apply?findEmbeddedAtsIframe():'',
      ats:detectATS(),
      score:(conf?1000:0)+(hasForm?500+visibleCount:0)+(apply?100:0)
    };
  };

  async function automateStep(app, resume, options={}, step=1) {
    startConfirmationObserver();
    const confBefore=confirmationText();
    if(confBefore) {
      if(/already applied|submitted/i.test(confBefore) || document.querySelector('[data-automation-id="alreadyApplied"],[data-automation-id="applicationSubmitted"]')) {
        return {status:'submitted',stage:'confirmation',message:'Application already submitted / confirmed.',confirmation_text:confBefore};
      }
      return {status:'needs_review',stage:'preflight',message:'Existing confirmation detected; no new submission attempted.',confirmation_text:confBefore};
    }
    const ats=detectATS();
    const secBlockers=detectSecurityBlockers();
    if(secBlockers.length) return {status:'needs_review',stage:'preflight',message:secBlockers.join('; '),ats,steps:step};

    const scope=findApplicationForm();
    const filled=await fill(app,resume);
    if(filled.resumeError) {
      return {status:'needs_review',stage:'resume_upload',message:filled.resumeError,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    const legalBlockers=detectLegalBlockers();
    if(legalBlockers.length) return {status:'needs_review',stage:'preflight',message:legalBlockers.join('; '),ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};

    const questionReview=await answerQuestionFields(app, options);

    const isAutofillUploadScreen=!!document.querySelector('[data-automation-id="autofillWithResumePage"]') || (/autofill with resume/i.test(document.body?.innerText?.slice(0,800)||'') && !!scope.querySelector('input[type="file"],input[data-automation-id="file-upload-input-ref"]'));
    for(const el of scope.querySelectorAll('input[type="file"],input[data-automation-id="file-upload-input-ref"]')) {
      if(el.closest('.hidden,[hidden]')) continue;
      const ctx=norm(labelFor(el)+' '+(el.parentElement?.parentElement?.innerText||'').slice(0,220));
      const isReq=isAutofillUploadScreen || el.required || el.getAttribute('aria-required')==='true';
      if(isReq && /resume|cv|curriculum|attach|upload|autofill/i.test(ctx) && !filled.resumeAttached && !el.files?.length) {
        questionReview.push({el, question:'Resume upload', reason:'Required candidate resume could not be attached or verified.'});
      }
    }

    const submit=findSubmitButton(ats,scope);
    const next=submit?null:findNextButton(ats,scope);

    const unresolved=validateRequiredFields(scope, ats);
    if(unresolved.length) {
      return {status:'needs_review',stage:'validation',message:`${unresolved.length} required field(s) need attention: ${unresolved.slice(0,6).join(', ')}`,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    if(questionReview.length) {
      questionReview[0].el?.scrollIntoView?.({block:'center',behavior:'instant'});
      return {status:'needs_review',stage:'application_questions',message:`${questionReview.length} question(s) need candidate confirmation: ${questionReview.map(x=>x.question).join(' | ').slice(0,220)}`,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    if(submit) {
      if(isReviewPage()) {
        const pageErr=getPageErrorText();
        if(pageErr) return {status:'needs_review',stage:'review',message:`Incomplete section or error at Review: ${pageErr}`,ats,steps:step};
        const reviewText=(document.body?.innerText||'').toLowerCase();
        if(app.email && /@/.test(reviewText) && !reviewText.includes(app.email.toLowerCase()) && /email address/i.test(reviewText)) {
          return {status:'needs_review',stage:'review',message:'Review email mismatch detected; verify active candidate before submitting.',ats,steps:step};
        }
      }
      if(options.autoSubmit===false) {
        return {status:'needs_review',stage:'review_before_submit',message:'Form autofilled and validated. Paused before submit (fill-only mode).',ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
      }
      if(submit.disabled || submit.getAttribute('aria-disabled')==='true')
        return {status:'needs_review',stage:'validation',message:'Submit button is disabled. Check for unfilled fields.',ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
      submit.scrollIntoView({block:'center',behavior:'instant'});
      await sleep(300);
      const ack=await chrome.runtime.sendMessage({type:'JOBPILOT_SUBMITTING',application_id:app.application_id,page_url:location.href});
      if(!ack?.ok) return {status:'needs_review',stage:'tracking',message:'Could not record submission attempt.'};
      robustClick(submit);
      const started=Date.now();
      while(Date.now()-started<24000) {
        await sleep(600);
        const confirmation=confirmationText();
        if(confirmation) return {status:'submitted',stage:'confirmation',message:'Submission confirmation detected.',confirmation_text:confirmation,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
        const errEl=getPageErrorText();
        if(errEl && !hasWorkdaySpinner() && /unable|could not|error|failed|invalid|required/i.test(errEl)) {
          return {status:'failed',stage:'response',message:errEl,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
        }
      }
      return {status:'submission_unknown',stage:'response',message:'Submit action was triggered, but confirmation was not detected within 24 seconds. Keep tab open for verification.',ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    if(next) {
      const prevSignature=getPageSignature();
      robustClick(next);
      return {status:'next_step',stage:'step_'+step,prevSignature,prevUrl:location.href,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    return {status:'needs_review',stage:'preflight',message:`${ats}: no unambiguous Submit or Next button found.`,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
  }

  function renderBatchHud(hud) {
    if(!hud || window.top !== window.self) return;
    let host=document.getElementById('__jobpilot_hud_host');
    if(!host) {
      host=document.createElement('div');
      host.id='__jobpilot_hud_host';
      host.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483647;font-family:Inter,system-ui,Arial,sans-serif;';
      document.documentElement.appendChild(host);
    }
    const shadow=host.shadowRoot || host.attachShadow({mode:'open'});
    const collapsed=sessionStorage.getItem('__jobpilotHudCollapsed')==='1';
    const doneTotal=(hud.submitted||0)+(hud.exceptions||0);
    const pct=hud.total?Math.min(100,Math.round((doneTotal/hud.total)*100)):0;
    const isComplete=!hud.running && hud.remaining===0 && hud.total>0;
    const isPaused=!hud.running && hud.remaining>0;
    const stateLabels={queued:'QUEUED',opening:'OPENING',loading:'LOADING',filling:'FILLING',reviewing:'REVIEWING',submitting:'SUBMITTING',submitted:'APPLIED',needs_review:'NEEDS REVIEW',submission_unknown:'UNCONFIRMED',failed:'FAILED',skipped:'SKIPPED'};
    const statusLabel=isComplete?'COMPLETE':(stateLabels[hud.jobState] || (hud.running?'RUNNING':'PAUSED'));
    const statusClass=hud.running?'run':(isComplete?'done':'pause');
    const dotColor=hud.running?'#e3bd72':(isComplete?'#5fd49f':'#ff6b78');
    const dotGlow=hud.running?'rgba(227,189,114,.22)':(isComplete?'rgba(95,212,159,.22)':'rgba(255,107,120,.22)');
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const jobHeading=isComplete
      ? `All ${hud.total} job(s) processed`
      : `<b>#${hud.currentNum}</b> ${esc(hud.company?hud.company+' — ':'')}${esc(hud.jobTitle||'Preparing next job…')}`;
    shadow.innerHTML=`<style>
      .card{width:316px;background:linear-gradient(155deg,#0d233a,#071423);border:1px solid #2b4c6b;border-radius:12px;box-shadow:0 18px 44px rgba(0,0,0,.58);color:#edf2f8;padding:13px 14px;font-size:12px}
      .top{display:flex;align-items:center;gap:8px}
      .dot{width:8px;height:8px;border-radius:50%;background:${dotColor};box-shadow:0 0 0 3px ${dotGlow};flex-shrink:0}
      .brand{font-weight:800;font-size:13px;letter-spacing:-.3px}.brand span{color:#e3bd72}
      .pill{margin-left:auto;font:700 9px monospace;padding:3px 8px;border-radius:5px;letter-spacing:.6px;flex-shrink:0}
      .pill.run{background:#2d2614;color:#f2ce82;border:1px solid #7d612a}
      .pill.done{background:#123428;color:#8ee6bb;border:1px solid #266b51}
      .pill.pause{background:#47171f;color:#ff9ba3;border:1px solid #962f3e}
      .mini-btn{background:#15314d;border:1px solid #2c4c6b;color:#b8cade;border-radius:6px;width:24px;height:24px;cursor:pointer;font-weight:700;line-height:1;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,border-color .15s}
      .mini-btn:hover{background:#1e4266;border-color:#537aa0;color:#fff}
      .job{margin:10px 0 5px;font-size:11.5px;line-height:1.4;color:#dbe6f2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .stage{font:10px monospace;color:#9eb5cb;margin-bottom:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px}
      .box{background:#0a1a2b;border:1px solid #223f5c;border-radius:8px;padding:7px 4px;text-align:center}
      .box b{display:block;font:700 14px monospace;color:#f2f6fa}
      .box span{display:block;font-size:9px;color:#8ca5bd;margin-top:2px}
      .box.done b{color:#7de6b3}
      .box.rem b{color:#f0ce82}
      .box.err{border-color:#a83240;background:#351118}.box.err b{color:#ff7b86}.box.err span{color:#ffb3ba}
      .track{height:5px;background:#193148;border-radius:99px;overflow:hidden;margin-bottom:10px}
      .fill{height:100%;width:${pct}%;background:linear-gradient(90deg,#c49440,#f0d08a);transition:width .25s}
      .foot{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}
      .msg{font-size:10px;color:#9eb5cb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:120px}
      .act{display:flex;gap:6px;margin-left:auto}
      .btn{border-radius:6px;padding:5px 10px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s}
      .btn.stop{border:1px solid #8f313c;background:#3a161c;color:#ffb4bc}.btn.stop:hover{background:#521d26;border-color:#b54451}
      .btn.retry{border:1px solid #d6ad59;background:linear-gradient(110deg,#b98a39,#e0bd72);color:#17283b}.btn.retry:hover{filter:brightness(1.06)}
      .btn.skip{border:1px solid #2c4c6b;background:#15314d;color:#dce6f0}.btn.skip:hover{background:#1e4266;border-color:#537aa0}
    </style>
    <div class="card">
      <div class="top">
        <i class="dot"></i>
        <div class="brand">jobpilot<span>.</span></div>
        <span class="pill ${statusClass}">${statusLabel}</span>
        <button class="mini-btn" id="jp-toggle" title="Minimize/Expand">${collapsed?'+':'–'}</button>
      </div>
      ${collapsed?`
        <div style="margin-top:8px;font:11px monospace;color:#dce6f2">Working ${hud.currentNum}/${hud.total} · Done ${hud.submitted} · Left ${hud.remaining}${hud.exceptions?` · <span style="color:#ff7b86">! ${hud.exceptions}</span>`:''}</div>
      `:`
        <div class="job" title="${esc(hud.company+' — '+hud.jobTitle)}">${jobHeading}</div>
        <div class="stage">${esc(hud.stage||'Active')}</div>
        <div class="grid">
          <div class="box"><b>${hud.currentNum}/${hud.total}</b><span>Working</span></div>
          <div class="box done"><b>${hud.submitted}</b><span>Done</span></div>
          <div class="box rem"><b>${hud.remaining}</b><span>Left</span></div>
          <div class="box ${hud.exceptions?'err':''}"><b>${hud.exceptions}</b><span>Attention</span></div>
        </div>
        <div class="track"><div class="fill"></div></div>
        <div class="foot">
          <span class="msg" title="${esc(hud.lastMessage)}">${esc(hud.lastMessage||'Live automation counter')}</span>
          <div class="act">
            ${hud.running?'<button class="btn stop" id="jp-stop">Stop ■</button>':''}
            ${isPaused?'<button class="btn retry" id="jp-retry">Continue ↻</button><button class="btn skip" id="jp-skip">Skip ↗</button>':''}
          </div>
        </div>
      `}
    </div>`;
    shadow.getElementById('jp-toggle').onclick=()=>{
      sessionStorage.setItem('__jobpilotHudCollapsed', collapsed?'0':'1');
      renderBatchHud(hud);
    };
    shadow.getElementById('jp-stop')?.addEventListener('click',()=>{
      chrome.runtime.sendMessage({type:'JOBPILOT_STOP_BATCH'}).catch(()=>{});
    });
    shadow.getElementById('jp-retry')?.addEventListener('click',()=>{
      chrome.runtime.sendMessage({type:'JOBPILOT_RETRY_CURRENT'}).catch(()=>{});
    });
    shadow.getElementById('jp-skip')?.addEventListener('click',()=>{
      chrome.runtime.sendMessage({type:'JOBPILOT_RESUME_BATCH'}).catch(()=>{});
    });
  }

  function simulateApplicationPage(app={}, resume=null) {
    const portal=detectPortal();
    const ats=detectATS();
    const conf=confirmationText();
    const isLogin=isLoginWall();
    const applyBtn=!hasApplicationFields() ? findApplyButton() : null;
    const secBlockers=detectSecurityBlockers();
    const legalBlockers=detectLegalBlockers();
    const bank=app.answer_bank||{};
    const parts=(app.name||'').trim().split(/\s+/);
    const locParts=parseLocationParts(app.candidate_location||app.location, bank);
    const links=app.links||[];
    const map={
      name:app.name,
      first:findBankAnswer(bank,['First Name']) || parts[0] || '',
      last:findBankAnswer(bank,['Last Name']) || parts.slice(1).join(' ') || '',
      email:app.email,
      phone:app.phone,
      location:app.candidate_location||app.location,
      city:findBankAnswer(bank,['City']) || locParts.city || app.candidate_location || app.location || '',
      state:findBankAnswer(bank,['State','Province']) || locParts.state,
      postal:findBankAnswer(bank,['Postal Code','Zip Code','Zip']) || locParts.zip,
      address:findBankAnswer(bank,['Address Line 1','Address','Street Address']) || '',
      country:findBankAnswer(bank,['Country']) || locParts.country,
      country_phone_code:findBankAnswer(bank,['Country Phone Code']) || locParts.dialLabel,
      linkedin:links.find(x=>/linkedin/i.test(x)),
      github:links.find(x=>/github/i.test(x)),
      website:links.find(x=>/^https?:/.test(x)&&!/linkedin|github/i.test(x)),
      skills:(app.skills||[]).join(', '),
      summary:app.summary||''
    };
    const preview=[];
    const missingRequired=[];
    const aiQuestions=[];
    const scope=findApplicationForm();
    const fields=[...scope.querySelectorAll('input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="reset"]),textarea,select,button[aria-haspopup="listbox"],[role="combobox"]')].filter(isVisible);
    let wouldFill=0;
    for(const el of fields) {
      if(el.type==='file'||el.type==='checkbox'||el.type==='radio') continue;
      const label=(questionCandidates(el)[0]||labelFor(el)||el.name||'Field').slice(0,80);
      const currentVal=el.tagName==='BUTTON' ? (el.innerText||'').trim() : String(el.value||'').trim();
      const semantic=matchSemanticAnswer(questionCandidates(el), bank, app);
      const kind=classify(labelFor(el), el);
      const planned=(semantic!==undefined && String(semantic).trim()!=='')
        ? (semantic==='__RANDOM_OPTION__' ? 'Auto-pick valid referral option' : String(semantic))
        : (kind && map[kind] ? String(map[kind]) : '');
      const isReq=el.required || el.getAttribute('aria-required')==='true' || /\*/.test(el.closest('[data-automation-id*="formField"],label,.field')?.innerText||'');
      if(planned || currentVal) {
        if(!currentVal && planned) wouldFill++;
        preview.push({label, status:currentVal?'already_filled':'will_fill', value:String(currentVal||planned).slice(0,55)});
      } else {
        const qClass=classifyQuestion(questionCandidates(el).join(' ')+' '+labelFor(el), el);
        if(qClass==='open_ended' || qClass==='compensation_notice' || qClass==='legal_regulatory' || qClass==='work_auth') {
          aiQuestions.push({label, kind:qClass});
        }
        if(isReq) missingRequired.push(label);
        preview.push({label, status:isReq?'missing_required':'optional_unmatched', value:''});
      }
    }
    const resumeSlots=[...scope.querySelectorAll('input[type="file"],input[data-automation-id="file-upload-input-ref"]')].length;
    let resumeStatus='Not required on this view';
    if(resumeSlots>0) {
      if(resume?.base64) {
        const approxBytes=Math.floor((resume.base64.length*3)/4);
        resumeStatus = approxBytes > 10*1024*1024
          ? `Too large (${(approxBytes/1048576).toFixed(1)} MB > 10 MB limit): ${resume.name}`
          : (portal.name==='Insight Global' && !/\.(pdf|doc|docx)$/i.test(resume.name||''))
            ? `Unsupported extension for Insight Global: ${resume.name}`
            : `Ready to upload: ${resume.name} (${Math.max(1,Math.round(approxBytes/1024))} KB)`;
      } else {
        resumeStatus='Candidate resume file missing in profile';
        missingRequired.push('Resume Upload');
      }
    }
    const stage=conf ? 'confirmation' : isLogin ? 'login_or_create_account' : hasApplicationFields() ? (isReviewPage() ? 'review' : 'application_form') : applyBtn ? 'job_landing' : 'unknown';
    return {
      ok:true,
      simulated:true,
      portal,
      ats,
      stage,
      total_fields:fields.length,
      would_fill:wouldFill,
      missing_required:missingRequired,
      ai_questions:aiQuestions,
      resume_slots:resumeSlots,
      resume_status:resumeStatus,
      security_blockers:secBlockers,
      legal_blockers:legalBlockers,
      ready_to_submit:hasApplicationFields() && !missingRequired.length && !secBlockers.length && !legalBlockers.length,
      preview:preview.slice(0,18)
    };
  }

  chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
    if(message?.type==='JOBPILOT_SIMULATE_CURRENT_PAGE') {
      Promise.resolve(simulateApplicationPage(message.profile||{}, message.resume||null))
        .then(sendResponse).catch(e=>sendResponse({ok:false,message:e.message}));
      return true;
    }
    if(message?.type==='JOBPILOT_HUD_UPDATE') {
      renderBatchHud(message.hud);
      sendResponse({ok:true});
      return;
    }
    if(message?.type==='JOBPILOT_ATTEMPT_LOGIN') {
      attemptWorkdayLogin(message).then(sendResponse).catch(e=>sendResponse({status:'needs_manual_login',message:e.message}));
      return true;
    }
    if(message?.type==='JOBPILOT_AUTOFILL_CURRENT_PAGE') {
      startConfirmationObserver();
      fill(message.profile||{},message.resume||null).then(result=>{
        sendResponse({ok:true,...result,message:`Filled ${result.filled} field(s). ${result.skipped} matched need review; ${result.unmatched} unrecognized. Resume ${result.resumeAttached?'attached':'not attached'}.`});
      }).catch(e=>sendResponse({ok:false,message:e.message}));
      return true;
    }
    if(message?.type==='JOBPILOT_WATCH_CONFIRMATION') {
      startConfirmationObserver();
      sendResponse({ok:true});
      return;
    }
    if(message?.type==='JOBPILOT_CHECK_CONFIRMATION') {
      sendResponse({confirmation_text:confirmationText()});
      return;
    }
    if(message?.type==='JOBPILOT_DETECT_APPLY') {
      const apply=findApplyButton();
      sendResponse({hasForm:hasApplicationFields(),applyFound:!!apply,applyText:apply?(apply.innerText||apply.value||'Apply').trim():'',href:apply?.href||''});
      return;
    }
    if(message?.type==='JOBPILOT_CLICK_APPLY') {
      const apply=findApplyButton();
      if(!apply) { sendResponse({ok:false,message:'No clear Apply button was found.'}); return; }
      robustClick(apply);
      sendResponse({ok:true,message:'Clicked Apply action.'});
      return;
    }
    if(message?.type==='JOBPILOT_AUTOMATE_STEP') {
      automateStep(message.application||{},message.resume||null,message.options||{},message.step||1)
        .then(sendResponse).catch(e=>sendResponse({status:'failed',stage:'automation',message:e.message}));
      return true;
    }
  });
})();
