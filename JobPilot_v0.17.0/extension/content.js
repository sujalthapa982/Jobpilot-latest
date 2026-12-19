(() => {
  if (window.__jobpilotContentLoaded) return;
  window.__jobpilotContentLoaded = true;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

  // Preserve non-Latin scripts and normalize accented Latin text for international job boards.
  const actionNorm = value => String(value || '').normalize('NFKD')
    .replace(/([\p{Script=Latin}])\p{M}+/gu,'$1').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();

  const APPLY_LABELS = new Set([
    'apply','apply now','apply today','apply online','apply manually','easy apply','quick apply',
    'one click apply','1 click apply','instant apply','direct apply','start application','begin application',
    'continue to application','continue to apply','proceed to apply','apply with cv','apply with resume','apply using cv','apply using resume','apply here','apply directly','go to application','view and apply','apply externally','apply external',
    'apply on company website','apply on the company website','apply on employer website','apply via company website',
    'send application','submit application','start your application','begin your application',
    'postuler','postuler maintenant','candidater','candidater maintenant','envoyer ma candidature','deposer ma candidature',
    'solicitar','solicitar ahora','postular','postular ahora','enviar candidatura','presentar solicitud',
    'bewerben','jetzt bewerben','jetzt bewerben','bewerbung starten','bewerbung senden',
    'solliciteren','direct solliciteren','nu solliciteren',
    'candidati','candidati ora','invia candidatura','invia la candidatura',
    'aplikuj','aplikuj teraz','zloz aplikacje','wyslij aplikacje',
    'ansok','ansok nu','skicka ansokan','sok stillingen','send ansogning',
    'hae','hae paikkaa','laheta hakemus',
    'basvur','simdi basvur','basvuru yap',
    'lamar agora','candidate se','candidatar se','envie sua candidatura','enviar candidatura',
    '応募する','今すぐ応募','応募','지원하기','지금 지원','지원하기',
    '立即申请','申请职位','申请','откликнуться','откликнуться сейчас','подать заявку',
    'відгукнутися','подати заявку','قدم الآن','تقدم الآن','تقدم للوظيفة',
    'अभी आवेदन करें','आवेदन करें','आवेदन भेजें',
    'lamar sekarang','kirim lamaran','ungga lamaran','ứng tuyển','ứng tuyển ngay','nộp hồ sơ',
    'สมัครงาน','สมัครเลย','応募する','הגש מועמדות','הגשת מועמדות'
  ].map(actionNorm));

  function isApplyActionLabel(value) {
    const t=actionNorm(value);
    if(!t || t.length>130 || /\b(applied|already applied|saved|remove saved|unsave|filter|search|sign in|log in|register|สมัครสมาชิก)\b/.test(t)) return false;
    if(APPLY_LABELS.has(t)) return true;
    if(/^(?:(?:easy|quick|one click|1 click|instant|direct) )?apply(?: now| today| online| manually)?$/.test(t)) return true;
    if(/^apply (?:for|to) (?:(?:this|the) )?(?:job|position|role|opportunity|vacancy|opening)$/.test(t)) return true;
    if(/^apply (?:on|at|via|through) (?:the )?(?:company|employer|job) (?:site|website|portal)$/.test(t)) return true;
    if(/^apply (?:with|in) (?:one|1) click$/.test(t)) return true;
    if(/^(?:start|begin) (?:your )?application$/.test(t)) return true;
    if(/^(?:i m|i am) interested(?: in (?:this )?(?:job|role|position|opportunity))?$/.test(t)) return true;
    return false;
  }

  function isSubmitActionLabel(value) {
    const t=actionNorm(value);
    if (/^(?:submit|submit application|submit your application|submit my application|send application|send my application|complete application|finish application|final submit|confirm application|apply|apply now|apply for this (?:job|position)|send|finish|complete)$/.test(t)) return true;
    return new Set([
      'envoyer','envoyer ma candidature','soumettre ma candidature','envoyer la candidature',
      'enviar','enviar solicitud','enviar candidatura','presentar solicitud','bewerbung absenden','bewerbung einreichen',
      'sollicitatie verzenden','kandidatur absenden','wyslij aplikacje','zloz aplikacje','skicka ansokan','laheta hakemus',
      'invia candidatura','submitten','başvuruyu gönder','başvuruyu tamamla','إرسال الطلب','إرسال طلبي',
      'आवेदन जमा करें','आवेदन भेजें','送信','応募する','지원서 제출','提交申请','отправить заявку','надіслати заявку',
      'enviar candidatura','kirim lamaran','nộp hồ sơ','ส่งใบสมัคร','שלח מועמדות'
    ].map(actionNorm)).has(t);
  }

  function isNextActionLabel(value) {
    const t=actionNorm(value);
    if (/^(?:next|next step|continue|continue application|continue to application|continue to next step|continue to review|save and continue|save continue|save next|proceed|proceed to next step|review|review application|go to next step|go to review|start application|begin application)$/.test(t)) return true;
    return new Set([
      'suivant','continuer','continuer la candidature','etape suivante','étape suivante','passer a la suite',
      'siguiente','continuar','continuar solicitud','siguiente paso','weiter','weiter zum nächsten schritt','fortfahren','nächster schritt',
      'volgende','doorgaan','volgende stap','avanti','continua','passo successivo','dalej','kontynuuj','następny krok',
      'nästa','fortsätt','nästa steg','seuraava','jatka','devam','continuar','próximo','próxima etapa',
      '次へ','続ける','다음','계속','下一步','继续','далее','продовжити','التالي','متابعة','आगे बढ़ें','जारी रखें',
      'lanjutkan','teruskan','tiếp tục','ถัดไป','הבא'
    ].map(actionNorm)).has(t);
  }

  function isStrongSubmissionSignal(value) {
    const t=actionNorm(value);
    if(!t || t.length>260) return false;
    if (/^(?:applied|application submitted|submitted successfully|application received|application successful|already applied|applied successfully)(?:\s|$)/.test(t)) return true;
    return /\b(?:thank you for applying|thanks for applying|we have received your application|we ve received your application|your application has been (?:submitted|received|sent)|your application was (?:submitted|received|sent)|you have successfully applied|you have successfully submitted|you ve successfully applied|you ve successfully submitted|you have already applied|you ve already applied|application submitted successfully|application received successfully|your application is complete|application completed successfully)\b/.test(t)
      || /(?:تم إرسال طلبك بنجاح|تم استلام طلبك|شكرًا لتقديمك|आपका आवेदन सफलतापूर्वक जमा|आपका आवेदन प्राप्त हो गया|応募が完了|지원이 완료|申请已提交|已收到您的申请|заявка успешно отправлена|ваша заявка получена|solicitud enviada correctamente|hemos recibido tu solicitud|bewerbung erfolgreich übermittelt|votre candidature a été envoyée|we hebben je sollicitatie ontvangen)/i.test(String(value||''));
  }

  function hasAppliedTick(value) {
    const raw=String(value||'').replace(/\s+/g,' ').trim();
    const t=actionNorm(raw);
    return /^(?:applied|already applied)(?:\s*[✓✔☑✅])?$/.test(raw) || /^(?:applied|already applied)$/.test(t);
  }

  // Query open shadow roots as well as the light DOM used by most ATS pages.
  function queryAllDeep(root, selector, depth=0) {
    if(!root || depth>7 || !root.querySelectorAll) return [];
    let found=[...root.querySelectorAll(selector)];
    if(depth<7) for(const host of root.querySelectorAll('*')) if(host.shadowRoot && host.id!=='__jobpilot_hud_host') found.push(...queryAllDeep(host.shadowRoot,selector,depth+1));
    return [...new Set(found)];
  }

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
    raw.push(el.getAttribute('aria-label'), el.placeholder, el.name, el.id, el.getAttribute('data-automation-id'));
    for(const id of (el.getAttribute('aria-describedby')||'').split(/\s+/)) if(id) raw.push(document.getElementById(id)?.innerText);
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
    return {country:'',code:'',label:''};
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
    if(direct!==undefined && String(direct).trim()!=='' && !/^__(RANDOM|SECOND)_OPTION__$|^(auto|random|any)$/i.test(String(direct).trim())) return direct;
    const text=candidates.join(' ').toLowerCase();
    const lookup=(keys)=>{
      const val=findBankAnswer(bank, keys);
      return (val!==undefined && String(val).trim()!=='') ? val : undefined;
    };
    if(/how did you hear|hear about us|referral source/.test(text)) {
      const bankVal=lookup(['How Did You Hear About Us?','How did you hear','Referral Source']);
      if(bankVal && !/^(auto|random|any)/i.test(String(bankVal).trim())) return bankVal;
      return undefined;
    }
    if(/current or former|previously worked|ever worked|worked (with|for|at) .* before|worked (with|for) us|ever been employed|former (employee|worker|associate)|past employee|contingent worker|contractor.*temporary/.test(text))
      return lookup(['Previous Worker','Former Employee','Have you previously worked for this company?','Current or former employee','Have you worked with us before?']); 
    if(/legal right to (reside and )?work|legally authorized|authorized to work|eligible to work|unrestricted work authorization|right to work in/.test(text))
      return lookup(['Work Authorization','Are you legally authorized to work in the United States?','Legal right to work']);
    if(/require.*sponsorship|visa sponsorship|immigration sponsorship|sponsorship (now|in the future|to maintain)/.test(text))
      return lookup(['Sponsorship','Visa Sponsorship','Will you now or in the future require sponsorship?']);
    if(/at least 18|18 years|over 18|18 or older|legal (working )?age/.test(text))
      return lookup(['At least 18 years old','18+','Are you at least 18 years of age?']); 
    if(/current ctc|current salary|present ctc|present salary|current compensation|current annual|existing ctc|existing salary|present compensation|annual compensation currently/.test(text))
      return /ctc/.test(text)?lookup(['Current CTC','Present CTC']):lookup(['Current Salary']);
    if(/expected ctc|expected salary|desired compensation|salary expectation|compensation requirement|desired salary|salary expectations|annual compensation.*seeking|target compensation|expected annual/.test(text))
      return /ctc/.test(text)?lookup(['Expected CTC']):lookup(['Desired Compensation','Expected Salary']);
    if(/highest.*(?:degree|education|qualification)|education level|highest level of education/.test(text)) return lookup(['Highest Education','Highest Degree','Education Level','Highest Qualification']);
    if(/employment type|type of employment|job type|employment preference/.test(text)) return lookup(['Employment Type','Employment Preference']);
    if(/earliest start|joining date|available to start|start date/.test(text)) return lookup(['Earliest Joining Date']);
    if(/serving notice/.test(text)) return lookup(['Serving Notice']);
    if(/notice period|how soon can you join|days to join|availability to join/.test(text)) return lookup(['Notice Period','Joining Time']);
    if(/willing.*relocat|open to relocat/.test(text)) return lookup(['Willing to Relocate']);
    if(/remote work|work remotely/.test(text)) return lookup(['Remote Work Preference']);
    if(/relevant experience|experience relevant|experience in this role/.test(text)) return lookup(['Relevant Experience']);
    if(/(?:years|months) of experience (?:with|in|using)|experience (?:with|in|using) [a-z]/.test(text)) return undefined;
    if(/total experience|years of experience|work experience.*years|overall experience|professional experience/.test(text))
      return lookup(['Total Experience','Years of Experience','Experience Years']);
    if(/non.?compete|non.?solicitation|post.?employment restriction|restrictive covenant/.test(text))
      return lookup(['Non-Compete Agreement','Post-Employment Restrictions','Non-Compete','Have you signed a non-compete?']);
    if(/relatives.*employed|family member.*work|relative.*working|relatives.*work|related to anyone|close.*employed/.test(text))
      return lookup(['Relatives Employed','Relatives','Do you have any relatives currently employed?']); 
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
    if(/country.?phone.?code|dial(?:ling|ing)?.?code|calling.?code/.test(s))return 'country_phone_code';
    if(el?.type==='tel' || /phone|mobile|telephone|contact.?number|cell.?number|whatsapp.?number/.test(s))return 'phone';
    if(el?.type==='email')return 'email';
    if(/^(name|nombre|nom complet|vollständiger name|姓名)$/.test(s)||el?.autocomplete==='name'||/^(name|fullname|full_name)$/i.test(el?.name||''))return 'name';
    if(/correo electronico|courriel|e mail adresse/.test(s))return 'email';
    if(/telefono|telephone|telefon/.test(s))return 'phone';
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

  function numericRangeOption(opts,value,label) {
    if(!/experience|notice period|days to join|years|months/i.test(label)) return null;
    const m=String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(years?|months?|days?)?$/i);
    if(!m) return null;
    const n=Number(m[1]); const unit=(m[2]||'').toLowerCase().replace(/s$/,'');
    const matches=opts.filter(o=>{
      const t=o.textContent.trim().toLowerCase();
      const u=t.match(/\b(years?|months?|days?)\b/)?.[1].replace(/s$/,'');
      if(unit&&u&&unit!==u) return false;
      let r=t.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)(?:\s*(?:years?|months?|days?))?$/);
      if(r) return n>=Number(r[1])&&n<=Number(r[2]);
      r=t.match(/^(\d+(?:\.\d+)?)\s*\+\s*(?:years?|months?|days?)?$/);
      return !!r&&n>=Number(r[1]);
    });
    return matches.length===1?matches[0]:null;
  }
  function nativeSet(el, value) {
    if(value == null || value === '' || el.disabled || el.readOnly) return false;
    const text=String(value);
    if(el.type==='number' && !/^-?\d+(\.\d+)?$/.test(text))return false;
    if(el instanceof HTMLSelectElement) {
      const validOpts=[...el.options].filter(o=>o.value && !o.disabled);
      const exact=validOpts.filter(o=>norm(o.textContent)===norm(text)||String(o.value).trim()===text.trim());
      const option=exact.length===1?exact[0]:(exact.length>1?null:(/^\d+(?:\.\d+)?(?:\s*(?:years?|months?|days?))?$/i.test(text.trim())?numericRangeOption(validOpts,text,labelFor(el)):(matchOptionElement(validOpts,[text],o=>o.textContent)||matchOptionElement(validOpts,[text],o=>o.value))));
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
    return el instanceof HTMLSelectElement ? !!el.value : String(el.value)===text;
  }

  function buildOptionSynonyms(want) {
    const target=norm(want);
    const alts=[target];
    const dial=String(want).match(/\(\+(\d+)\)|^\+(\d+)$/);if(dial) alts.push(dial[1]||dial[2]);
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
    return queryAllDeep(document,'[role="option"],[data-automation-id="promptOption"],[class*="select__option"],li[data-value]').filter(o=>{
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
    if(!isUnset) return false; // Preserve existing selections.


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
      return !!afterText && !/^(select|select one|choose|please select|--)/.test(afterText) && candidates.some(want=>buildOptionSynonyms(want).some(a=>afterText===a));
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
      if(desired==='__RANDOM_OPTION__' || desired==='__SECOND_OPTION__') {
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
    const boxes=queryAllDeep(findApplicationForm(),'button[aria-haspopup="listbox"],[role="combobox"],[aria-haspopup="listbox"],[data-automation-id="selectWidget"]').filter(isVisible);
    for(const box of boxes) {
      if(box.disabled || box.getAttribute('aria-disabled')==='true' || isRecommendationContext(box) || box.matches('select')) continue;
      if(box.matches('input') && box.value.trim()) continue;
      if(box.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]')) continue;
      const cands=questionCandidates(box);
      const label=labelFor(box);
      if(/terms|privacy|consent|certif|attest|acknowledge|declaration|background check|i agree/i.test(label)) continue;
      let desired=matchSemanticAnswer(cands, bank, app);
      let fallbackList=null;
      if(desired!==undefined && String(desired).trim()!=='') {
        fallbackList=[desired];
      } else {
        const kind=classify(label, box);
        if(kind==='phone_type') fallbackList=[findBankAnswer(bank,['Phone Device Type'])].filter(Boolean);
        else if(kind==='country') fallbackList=[map.country].filter(Boolean);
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

  async function fillRadiosAndCheckboxes(bank, app) {
    let filled=0;
    const seenGroups=new Set();
    for(const radio of queryAllDeep(findApplicationForm(),'input[type="radio"]')) {
      if(radio.disabled || !isVisible(radio) || isRecommendationContext(radio)) continue;
      const key=radio.name || radio.closest('[role="radiogroup"],fieldset,[data-automation-id*="formField"]')?.id || '';
      if(key && seenGroups.has(key)) continue;
      const groupRadios=radio.name
        ? queryAllDeep(findApplicationForm(),`input[type="radio"][name="${CSS.escape(radio.name)}"]`)
        : [...(radio.closest('[role="radiogroup"],fieldset,[data-automation-id*="formField"]')?.querySelectorAll('input[type="radio"]')||[radio])];
      if(groupRadios.some(r=>r.checked)) { if(key) seenGroups.add(key); continue; }
      if(key) seenGroups.add(key);
      const container=radio.closest('[role="radiogroup"],fieldset,[class*="field"],[class*="question"],[data-automation-id*="formField"]');
      const qText=(container?.querySelector('legend,h3,h4,.label,[class*="label"],[class*="question"],[data-automation-id="formLabel"]')?.innerText || container?.innerText?.split('\n')[0] || '').trim();
      if(!qText || /terms|privacy|consent|certif|attest|acknowledge|declaration|background check|i agree/i.test(qText)) continue;
      if(excludedAction(radio)) continue;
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
        if(match.checked) filled++;
      }
    }
    for(const cb of queryAllDeep(findApplicationForm(),'input[type="checkbox"]')) {
      if(cb.disabled || cb.checked || !isVisible(cb) || excludedAction(cb)) continue;
      const cands=questionCandidates(cb);
      const joined=norm(cands.join(' '));
      if(/preferred name|terms|privacy|consent|certif|attest|acknowledge|declaration|background check|i agree/i.test(joined)) continue;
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
    for(const group of queryAllDeep(findApplicationForm(),'[role="radiogroup"]')) {
      if(!isVisible(group)||isRecommendationContext(group)||group.querySelector('input[type="radio"],[aria-checked="true"]')) continue;
      const question=questionCandidates(group).join(' ')||group.querySelector('legend,h3,h4,label')?.innerText||'';
      if(!question||/terms|privacy|consent|certif|attest|acknowledge|declaration|background check|i agree/i.test(question)) continue;
      const answer=matchSemanticAnswer([question],bank,app);if(answer===undefined)continue;
      const items=queryAllDeep(group,'[role="radio"]').filter(el=>isVisible(el)&&el.getAttribute('aria-disabled')!=='true');
      const selected=matchOptionElement(items,[answer],el=>actionText(el));if(selected){selected.click();if(selected.getAttribute('aria-checked')==='true')filled++;}
    }

    // Generic ARIA controls used by modern React/Vue ATS forms.
    for(const cb of queryAllDeep(findApplicationForm(),'[role="checkbox"]')) {
      if(!isVisible(cb)||isRecommendationContext(cb)||cb.getAttribute('aria-checked')==='true'||cb.getAttribute('aria-disabled')==='true') continue;
      const cands=questionCandidates(cb), joined=norm(cands.join(' '));
      if(!joined || /terms|privacy|consent|certif|attest|acknowledge|declaration|background check|i agree/.test(joined)) continue;
      const ans=matchSemanticAnswer(cands,bank,app);
      if(ans!==undefined && /^(yes|true|1|agree|checked)$/i.test(String(ans).trim())) {
        cb.click(); cb.dispatchEvent(new Event('change',{bubbles:true}));
        if(cb.getAttribute('aria-checked')==='true') filled++;
      }
    }
    // Custom listboxes/comboboxes: only interact when a verified answer maps to a visible option.
    for(const combo of queryAllDeep(findApplicationForm(),'[role="combobox"],[aria-haspopup="listbox"]')) {
      if(!isVisible(combo)||combo.disabled||combo.getAttribute('aria-disabled')==='true'||isRecommendationContext(combo)) continue;
      const cands=questionCandidates(combo), answer=matchSemanticAnswer(cands,bank,app);
      if(answer===undefined || !String(answer).trim()) continue;
      const current=norm(combo.innerText||combo.value||combo.getAttribute('aria-label')||'');
      if(current && current.includes(norm(answer))) continue;
      combo.click();
      await sleep(120);
      const options=queryAllDeep(document,'[role="option"],[role="listbox"] [role="option"],[data-testid*="option" i]')
        .filter(el=>isVisible(el)&&el.getAttribute('aria-disabled')!=='true');
      const option=matchOptionElement(options,[answer],el=>actionText(el)||el.innerText||el.textContent||'');
      if(option) {
        option.click();
        combo.dispatchEvent(new Event('input',{bubbles:true}));
        combo.dispatchEvent(new Event('change',{bubbles:true}));
        filled++;
      } else {
        // Do not leave an unmatched popup open or select a merely similar option.
        combo.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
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
      const isReq=fieldRequired(el) || el.closest('[data-portal="insight-global"]')!==null;
      return isReq && /terms|privacy|consent|certif|attest|accurate|authorization|authorize|agreement|acknowledge|reviewed/i.test(lbl);
    });
    return requiredLegal.length ? ['Required legal or privacy consent attestation needs your manual review'] : [];
  }

  function robustClick(el) {
    if(!el || !isVisible(el) || el.disabled || el.getAttribute('aria-disabled')==='true') return false;
    try { el.scrollIntoView({block:'center',behavior:'instant'}); } catch {}
    try { el.focus?.({preventScroll:true}); } catch { try { el.focus?.(); } catch {} }
    try {
      const r=el.getBoundingClientRect(), x=r.left+Math.max(1,r.width/2), y=r.top+Math.max(1,r.height/2);
      if(typeof PointerEvent==='function') {
        el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerType:'mouse',button:0,clientX:x,clientY:y}));
        el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerType:'mouse',button:0,clientX:x,clientY:y}));
      }
      el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,view:window,button:0,clientX:x,clientY:y}));
      el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,cancelable:true,view:window,button:0,clientX:x,clientY:y}));
    } catch {}
    try { el.click(); return true; } catch { return false; }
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
    if(hasLoginControls()) return true;
    return false; // A Login to Apply CTA is an entry action, not an existing login form.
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
    const fields=[...document.querySelectorAll('input,select,textarea,[role="combobox"]')].filter(el=>isVisible(el)&&!excludedAction(el)).slice(0,40).map(el=>[el.name,el.id,el.type,el.getAttribute('aria-label')].join(':'));
    return ((sec?.getAttribute('data-automation-id')||'')+'|'+(hdr?.innerText||'').trim().replace(/\s+/g,' ').slice(0,80)+'|'+fields.join('|')); 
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
      for(const cb of queryAllDeep(findApplicationForm(),'input[type="checkbox"]')) {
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

  async function requestAiFieldMappings(app) {
    if(!app?.candidate_id) return {applied:0,reason:'Candidate profile not linked.'};
    const scope=findApplicationForm();
    const els=queryAllDeep(scope,'input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="search"]),textarea,select,[role="combobox"]')
      .filter(el=>isVisible(el)&&!el.disabled&&!el.readOnly&&!isRecommendationContext(el)&&!String(el.value||'').trim());
    const fields=[];
    const refs=[];
    for(const el of els.slice(0,80)) {
      const label=(labelFor(el)||questionCandidates(el).join(' ')).trim().slice(0,300);
      if(!label || /password|social security|national id|passport|work authorization|authorized to work|sponsor|citizen|visa|gender|race|ethnicity|veteran|disability|salary|compensation|notice period|terms|privacy|consent|certif|attest|background check|i agree/i.test(label)) continue;
      const options=el.tagName==='SELECT'?[...el.options].filter(o=>o.value&&!o.disabled).slice(0,40).map(o=>o.textContent.trim()):[];
      fields.push({label,type:el.type||el.tagName.toLowerCase(),options,required:fieldRequired(el),name:el.name||'',placeholder:el.getAttribute('placeholder')||''});
      refs.push(el);
    }
    if(!fields.length) return {applied:0,reason:'No eligible blank fields.'};
    try {
      const result=await chrome.runtime.sendMessage({type:'JOBPILOT_INTERPRET_FORM',candidate_id:app.candidate_id,fields,job_title:app.job_title||'',job_company:app.company||''});
      if(!result?.ok || !Array.isArray(result.fields)) return {applied:0,reason:result?.error||'AI mapping unavailable.'};
      let applied=0;
      for(const item of result.fields) {
        const i=Number(item.index),el=Number.isInteger(i)?refs[i]:null;
        if(!el || !item.candidate_value || item.requires_review || item.confidence!=='high' || !isVisible(el) || String(el.value||'').trim()) continue;
        const value=String(item.candidate_value).trim();
        if(el.tagName==='SELECT') {
          const opt=[...el.options].find(o=>o.value && norm(o.textContent)===norm(value));
          if(opt && nativeSet(el,opt.value)) applied++;
        } else if(el.getAttribute('role')==='combobox') {
          if(nativeSet(el,value)) { el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true})); await sleep(120); el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); applied++; }
        } else if(nativeSet(el,value)) applied++;
      }
      return {applied,provider:result.provider||'',model:result.model||''};
    } catch(e) { return {applied:0,reason:e.message}; }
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
      city:findBankAnswer(bank,['City']) || locParts.city || '',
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
    const fields=queryAllDeep(findApplicationForm(),'input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="search"]),textarea,select');
    for(const el of fields) {
      if(el.type==='file'||el.type==='checkbox'||el.type==='radio') continue;
      if(!isVisible(el) || isRecommendationContext(el) || el.disabled || el.readOnly) continue;
      if(String(el.value||'').trim() && (el.tagName!=='SELECT' || !/^(select|choose|please select|--)/i.test(el.selectedOptions?.[0]?.textContent||''))) continue;
      if(el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"],[data-automation-id="responsiveMonikerInput"]')) continue;
      const label=labelFor(el);
      if(/terms and conditions|privacy policy|consent declaration|certify|attestation|i acknowledge|background check|i agree/i.test(label)) continue;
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
      let value=map[kind];
      if(kind==='phone') {
        const raw=String(value), digits=raw.replace(/\D/g,'');
        const separate=fields.some(f=>f!==el&&isVisible(f)&&/country.?phone.?code|dial.?code|calling.?code/i.test(labelFor(f)));
        const dial=String(map.dial_code||findBankAnswer(bank,['Country Phone Code'])||'').replace(/\D/g,'');
        if(raw.startsWith('+') && dial && digits.startsWith(dial) && (separate || (el.maxLength>0 && digits.length>el.maxLength))) value=digits.slice(dial.length);
        else if(el.type==='number'||(el.maxLength>0&&digits.length===el.maxLength)) value=digits;
      }
      if(nativeSet(el,value)) filled++; else skipped++;
    }

    filled += await fillRadiosAndCheckboxes(bank, app);
    if(detectATS()==='Workday') {
      filled += await fillWorkdayMultiSelects(map, bank, app);
    }
    filled += await fillCustomComboboxes(map, bank, app);
    if(detectATS()==='Workday') {
      filled += await fillWorkdaySkills(app.skills);
    }

    let resumeError='';
    const documents=resume?.documents||{};
    const defaultResume=documents.resume||((resume?.base64&&!documents.cv)?resume:null)||documents.cv||resume;
    const eligible=resumeInputs(findApplicationForm());
    if(!eligible.length && hasResumeStage()) eligible.push(...resumeInputs());
    const explicit=eligible.filter(el=>/resume|\bcv\b|curriculum/i.test(fileContext(el))||el.getAttribute('data-automation-id')==='file-upload-input-ref');
    const targets=explicit.length?explicit:(eligible.length===1&&hasResumeStage()?eligible:[]);
    const attachmentResults=[];
    for(const input of targets) {
      const cvOnly=/\bcv\b|curriculum vitae/i.test(fileContext(input))&&!/resume/i.test(fileContext(input));
      const doc=cvOnly?(documents.cv||defaultResume):defaultResume;
      if(!doc?.base64) continue;
      const uploadConfirmed=()=>[...document.querySelectorAll('[data-automation-id="file-upload-successful"],[data-automation-id="file-upload-item"],[data-resume-uploaded]')].some(el=>isVisible(el)&&String(el.innerText||el.getAttribute('data-resume-uploaded')||'').includes(doc.name)&&!/(uploading|failed|error)/i.test(el.innerText||''));
      if(input.files?.length) {
        if(input.files[0].name===doc.name) {resumeAttached=true;attachmentResults.push({kind:cvOnly?'cv':'resume',name:doc.name});continue;}
        resumeError='A different document is already attached; verify it manually.';continue;
      }
      if(uploadConfirmed()) {resumeAttached=true;attachmentResults.push({kind:cvOnly?'cv':'resume',name:doc.name});continue;}
      try {
        const binary=atob(doc.base64), bytes=new Uint8Array(binary.length);
        for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
        const atsNow=detectATS();
        if(bytes.length>10*1024*1024) {resumeError='Document exceeds 10 MB limit.';continue;}
        if(atsNow==='Insight Global'&&!/\.(pdf|doc|docx)$/i.test(doc.name||'')) {resumeError='Insight Global requires PDF, DOC or DOCX.';continue;}
        const suffix=doc.name?.split('.').pop()?.toLowerCase();
        const accepted=(input.accept||'').split(',').map(a=>a.trim().toLowerCase()).filter(Boolean);
        const mimeByExt={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',txt:'text/plain'};
        const mime=mimeByExt[suffix]||doc.type||'application/octet-stream';
        if(accepted.length&&!accepted.some(a=>a==='.'+suffix||a===mime||a==='*/*'||(a.endsWith('/*')&&mime.startsWith(a.slice(0,-1))))) {resumeError='Saved document format is not accepted by this upload control.';continue;}
        const file=new File([bytes],doc.name,{type:mime});const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
        input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));input.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
        let attached=input.files?.[0]?.name===doc.name||uploadConfirmed();
        if(attached&&atsNow==='Workday') {
          const dropzone=input.closest('[data-automation-id="file-upload-drop-zone"]')||document.querySelector('[data-automation-id="file-upload-drop-zone"]');
          const started=Date.now();let dropped=false;
          while(Date.now()-started<9000&&!uploadConfirmed()) {
            if(!dropped&&dropzone&&Date.now()-started>1200) {dropped=true;try{for(const kind of ['dragenter','dragover','drop']) dropzone.dispatchEvent(new DragEvent(kind,{dataTransfer:dt,bubbles:true,cancelable:true}));}catch{}}
            await sleep(300);
          }
          attached=uploadConfirmed();if(!attached) resumeError='Workday document upload acceptance was not confirmed.';
        }
        resumeAttached ||= !!attached;if(attached)attachmentResults.push({kind:cvOnly?'cv':'resume',name:doc.name});
        if(!attached&&!resumeError) resumeError='Document attachment could not be verified.';
      } catch(e) {skipped++;resumeError='Document could not be attached.';}
    }
    return {filled,skipped,unmatched,resumeAttached,resumeError,attachmentResults,ats:detectATS()};
  }

  function findApplicationForm() {
    const ats=detectATS();
    if(ats==='Workday' || ats==='Ashby' || ats==='Lever' || ats==='Hirist' || ats==='Insight Global') return document;
    const forms=queryAllDeep(document,'form').filter(f=>isVisible(f)&&!isRecommendationContext(f)&&!/newsletter|subscribe|job alerts|search jobs/i.test((f.innerText||'')+' '+f.id+' '+f.className));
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
    const candidates=[...new Set([...list,'button[type="submit"]','input[type="submit"]','button','[role="button"]'].flatMap(s=>queryAllDeep(scope,s)))].filter(isVisible);
    const exact=candidates.filter(el=>!excludedAction(el) && !el.disabled && el.getAttribute('aria-disabled')!=='true' &&
      (/^(submit application|submit your application|submit my application|submit demonstration|complete application|send application|apply on hirist|submit)$/i.test(actionText(el)) || (isSubmitActionLabel(actionText(el)) && !isApplyActionLabel(actionText(el)) && (el.type==='submit'||/application|candidature|solicitud|bewerbung/i.test(actionText(el))))));
    if(exact.length===1) return exact[0];
    if(exact.length>1) return null;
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
    const byText=queryAllDeep(scope,'button,[role="button"],a[role="button"],input[type="button"],input[type="submit"]').filter(el=>isNextActionLabel(actionText(el))||/^(save & next)$/i.test(actionText(el)));
    return [...candidates,...byText].find(el=>isVisible(el) && !excludedAction(el) && !el.disabled && el.getAttribute('aria-disabled')!=='true')||null;
  }

  function confirmationText() {
    const wdEl=document.querySelector('[data-automation-id="applicationSubmitted"],[data-automation-id="thankYouMessage"],[data-automation-id="confirmationMessage"],[data-automation-id="submissionConfirmation"],[data-automation-id="alreadyApplied"],[data-application-confirmed]');
    if(wdEl && isVisible(wdEl) && !excludedAction(wdEl)) {
      const message=(wdEl.innerText||'').trim();
      if(/thank you for applying|application (?:has been |was )?(?:submitted|received)|applied successfully/i.test(message)) return message.slice(0,220);
    }
    const hdr=[...document.querySelectorAll('h1,h2,[data-automation-id="headerTitle"]')].find(el=>isVisible(el) && !excludedAction(el) &&
      /thank you for applying|thanks for applying|application submitted|application received|applied successfully/i.test(el.innerText||''));
    if(hdr) return (hdr.innerText||'').trim().slice(0,220);
    const alerts=[...document.querySelectorAll('[role="status"],[role="alert"],.success-message,.confirmation-message,#confirmation,[data-application-confirmed]')].filter(el=>isVisible(el)&&!excludedAction(el));
    for(const el of alerts) { const text=(el.innerText||'').trim(); if(/thank you for applying|application (?:has been |was )?(?:submitted|received)|applied successfully|successfully applied/i.test(text)) return text.slice(0,220); }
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

  function fileContext(el) {
    // Prefer the input's own label; broad ancestors can include both Resume and Cover Letter.
    const own=norm([el.name,el.id,el.getAttribute('aria-label'),el.getAttribute('title'),el.getAttribute('data-automation-id'),...(el.labels?[...el.labels].map(l=>l.innerText):[])].filter(Boolean).join(' '));
    if(/resume|\bcv\b|curriculum|cover.?letter|portfolio|transcript|writing.?sample/.test(own)) return own;
    const local=norm(labelFor(el)+' '+(el.parentElement?.innerText||'').slice(0,160));
    return local||own;
  }
  function resumeInputs(root=document) {
    return queryAllDeep(root,'input[type="file"],input[data-automation-id="file-upload-input-ref"]').filter(el=>{
      if(el.disabled || el.closest('section.hidden,[data-step].hidden,[hidden],[inert]') || isRecommendationContext(el)) return false;
      return !/(cover.?letter|portfolio|transcript|writing.?sample)/i.test(fileContext(el));
    });
  }
  function documentUploadAction(scope=document) {
    const matches=queryAllDeep(scope,'button,[role="button"],a').filter(el=>isVisible(el)&&!el.disabled&&!isRecommendationContext(el)&&/^(attach|upload|choose|select|add) (?:your |a )?(?:resume|cv|curriculum vitae|résumé)$/i.test(actionText(el)));
    return matches.length===1?matches[0]:null;
  }
  function hasResumeStage() {
    const files=resumeInputs();
    if(!files.length) return /application|apply|candidature|bewerbung/i.test(location.pathname+' '+(document.querySelector('h1,h2')?.innerText||''))&&!!documentUploadAction();
    const text=norm((document.body?.innerText||'').slice(0,1800)+' '+location.pathname);
    return files.some(el=>/(resume|\bcv\b|curriculum|upload|attach|file upload)/i.test(fileContext(el))) || /jobregisterform|application|resume|curriculum|upload your cv|your device/.test(text);
  }
  function hasApplicationFields() {
    if(isLoginWall()) return false;
    if(hasResumeStage()) return true;
    if(document.querySelector('[data-automation-id="myInformationPage"],[data-automation-id="myExperiencePage"],[data-automation-id="applicationQuestionsPage"],[data-automation-id="voluntaryDisclosuresPage"],[data-automation-id="selfIdentificationPage"],[data-automation-id="reviewPage"],[data-automation-id="autofillWithResumePage"]')) return true;
    const wdNav=document.querySelector('button[data-automation-id="bottom-navigation-next-button"],button[data-automation-id="bottom-navigation-submit-button"],button[data-automation-id="pageFooterNextButton"],button[data-automation-id="pageFooterSubmitButton"]');
    if(wdNav && isVisible(wdNav)) return true;
    if((/myworkdayjobs|workday/i.test(location.hostname)) && !findApplyButton()) {
      const wdAction=[...document.querySelectorAll('button,[role="button"]')].find(el=>isVisible(el)
        && /^(save and continue|submit|submit application|review)$/i.test((el.innerText||'').trim().replace(/\s+/g,' ')));
      if(wdAction) return true;
    }
    const visibleInputs=queryAllDeep(document,'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="search"]),textarea,select,[role="combobox"],button[aria-haspopup="listbox"]').filter(el=>isVisible(el)&&!isRecommendationContext(el));
    const appHeading=/application|apply for|bewerbung|candidature|solicitud|candidatura|आवेदन/i.test((document.querySelector('h1,h2,[role="heading"]')?.innerText||'')+' '+location.pathname);
    if(appHeading && visibleInputs.some(el=>['email','tel'].includes(el.type)||classify(labelFor(el),el)) && (!findApplyButton()||visibleInputs.length>=2)) return true;
    if(appHeading && !visibleInputs.length && findOptionalSkip(document) && !findApplyButton()) return true;
    const hasEmail=visibleInputs.some(el=>el.type==='email' || /e.?mail/i.test(labelFor(el)));
    const hasFile=document.querySelectorAll('input[type="file"],input[data-automation-id="file-upload-input-ref"]').length>0;
    const hasNameOrPhone=visibleInputs.some(el=>/first.?name|last.?name|full.?name|phone|linkedin|resume|how did you hear|sponsorship|compensation|gender|disability|veteran/i.test(labelFor(el)));
    if(visibleInputs.length>=2 && (hasEmail || hasFile || hasNameOrPhone)) {
      const applyNow=findApplyButton();
      const relevant=visibleInputs.filter(el=>el.type==='email'||el.type==='tel'||/first.?name|last.?name|full.?name|e.?mail|phone|resume|linkedin|how did you hear|address|city|country|sponsorship|compensation|gender|disability|veteran/i.test(labelFor(el)));
      if(applyNow && !hasFile && relevant.length<3) return false;
      return true;
    }
    const forms=[...document.querySelectorAll('form')].filter(isVisible);
    return forms.some(f=>!isRecommendationContext(f)&&!/newsletter|subscribe|job alerts|sign up for alerts|search jobs/i.test((f.innerText||'')+' '+f.id+' '+f.className) && (f.querySelector('input[type="file"]') || /application|bewerbung|candidature|solicitud/i.test((f.id||'')+' '+(f.className||'')) || (appHeading&&f.querySelector('input[type="email"],input[type="tel"]'))));
  }

  function isReviewPage() {
    if(document.querySelector('[data-automation-id="reviewPage"]')) return true;
    const hdr=document.querySelector('[data-automation-id="applyFlowPage"] h2,[data-automation-id="applyFlowPage"] h1,[data-automation-id="headerTitle"],h2,h1');
    return /^review$/i.test((hdr?.innerText||'').trim());
  }

  const RELATED_REGION = 'nav,footer,[role="complementary"],[class*="recommend" i],[id*="recommend" i],[class*="similar" i],[id*="similar" i],[class*="related" i],[id*="related" i],[class*="suggest" i],[id*="suggest" i],[class*="sponsored" i],[class*="job-list" i],[class*="search-result" i],[data-testid*="similar" i],[data-testid*="recommend" i]';
  function excludedAction(el) { return !!el.closest(RELATED_REGION); }
  function nearRecommendation(el) { return !!el.closest('[class*="job-card" i],[class*="jobcard" i],[class*="jobresult" i],[class*="job-result" i]'); }
  function normalizedUrl(raw) {
    try { const u=new URL(raw,location.href); u.hash=''; for(const k of [...u.searchParams.keys()]) if(/^(utm_.*|ref|pref|jobPos|trk|fbclid|gclid)$/i.test(k)) u.searchParams.delete(k); u.searchParams.sort(); return u.origin+u.pathname.replace(/\/$/,'')+u.search; } catch {return '';}
  }
  function targetPageMatches(app) {
    if(!app) return true;
    const here=normalizedUrl(location.href);
    const known=[app.job_url,app.apply_url].filter(Boolean).map(normalizedUrl).filter(Boolean);
    if(known.includes(here)) return true;
    const id=vacancyId(location.href);
    if(id && known.some(k=>{try{return new URL(k).hostname===location.hostname && vacancyId(k) && vacancyId(k)!==id;}catch{return false;}})) return false;
    const verified=normalizedUrl(app.__jpVerifiedPageUrl||'');
    if(app.__jpVerifiedPageUrl && verified===here) return true;
    if(id && known.some(k=>{try{return new URL(k).hostname===location.hostname && vacancyId(k)===id;}catch{return false;}})) return true;
    if(known.some(k=>{try{const a=new URL(k),h=new URL(here);return a.protocol==='http:'&&h.protocol==='https:'&&a.hostname===h.hostname&&a.pathname===h.pathname&&a.search===h.search;}catch{return false;}})) return true;
    let sameSite=false;
    for(const k of known) { try { if(new URL(k).origin===new URL(here).origin) sameSite=true; } catch {} }
    const title=norm(app.job_title), company=norm(app.company);
    if(!title) return false;
    const headings=[...document.querySelectorAll('h1,[data-automation-id="jobPostingHeader"],[itemprop="title"]')].filter(el=>isVisible(el)&&!excludedAction(el));
    const headingText=headings.map(el=>norm(el.innerText)).join(' ');
    const bodyText=norm((document.querySelector('main,[role="main"],article')||document.body).innerText||'');
    const tokens=title.split(' ').filter(t=>t.length>2);
    const overlap=tokens.length?tokens.filter(t=>headingText.includes(t)||bodyText.includes(t)).length/tokens.length:0;
    const companyOk=!company || company.split(' ').filter(t=>t.length>1).some(t=>bodyText.includes(t)||headingText.includes(t));
    if((sameSite || !known.length) && companyOk && (overlap>=0.5 || headings.some(h=>norm(h.innerText)===title))) return true;
    if(sameSite && tokens.length && tokens.some(t=>headingText.includes(t))) return true;
    return false;
  }
  const APPLY_ACTION_RE = /^(apply|apply now|apply today|apply here|apply online|apply directly|apply for (this |the )?(job|position|role|vacancy|opening)|apply to (this |the )?(job|position|role|vacancy|opening)|apply with (cv|resume|linkedin|indeed)|apply using (cv|resume)|quick apply|easy apply|instant apply|one[- ]?click apply|1[- ]?click apply|start (your )?application|begin (your )?application|start applying|continue (to|with) (the |your )?application|continue application|submit (your )?(resume|cv|application)|send (your )?application|i'?m interested|autofill with resume|apply manually)$/i;
  const AUTH_APPLY_RE = /(login|log in|sign in|register|create (an )?account|create (a )?profile) (to|and|&) apply/i;
  const APPLIED_STATE_RE = /^(✓\s*)?(already applied|applied|application submitted|application sent|you have applied|you've applied|you applied)$/i;
  function actionText(el) { return (el.innerText||el.value||el.getAttribute('aria-label')||el.title||'').replace(/\s+/g,' ').trim(); }
  function classifyAction(el) {
    const text=actionText(el);
    const hint=(el.getAttribute('data-automation-id')||'')+' '+(el.getAttribute('data-qa')||'')+' '+(el.id||'')+' '+(el.name||'');
    if(APPLIED_STATE_RE.test(text)||/alreadyapplied/i.test(hint.replace(/[^a-z]/gi,''))) return {kind:'already',text};
    if(AUTH_APPLY_RE.test(text)) return {kind:'auth_apply',text};
    if(APPLY_ACTION_RE.test(text)||/^(autofillwithresume|applymanually)$/i.test((el.getAttribute('data-automation-id')||'').replace(/[^a-z]/gi,''))||/^(apply_button|applybutton|btn-apply|apply-btn)$/i.test((el.getAttribute('data-qa')||'').trim()+' '+(el.id||'').trim())) return {kind:'apply',text};
    if(/\b(apply|apply now|apply for this job)\b/i.test(text) && text.length<=40 && !/\b(filter|filters|sort|search|clear|cancel|remove|delete|reset)\b/i.test(text)) return {kind:'apply',text};
    return {kind:'none',text};
  }
  function alreadyAppliedText() {
    const scope=document.querySelector('[data-automation-id="jobPostingPage"],[class*="job-detail" i],main,[role="main"],article')||document.body;
    if(!scope) return '';
    const nodes=queryAllDeep(scope,'button,span,div,[role="status"],[role="alert"],[data-automation-id="alreadyApplied"],[class*="applied-badge" i],[class*="status-applied" i]');
    for(const el of nodes) {
      if(!isVisible(el)||isRecommendationContext(el)||el.closest(CARD_REGION)) continue;
      const t=actionText(el);
      if(/^(?:you (?:have |have already |already )?applied (?:for|to) this (?:job|position|role)|you(?:'ve| have) already applied(?: for this (?:job|position|role))?|already applied(?: for this (?:job|position|role))?)[.!]?$/i.test(t) && (el.disabled || el.matches?.('[role="status"],[role="alert"],[data-automation-id="alreadyApplied"]') || el.getAttribute('aria-disabled')==='true')) return t;
    }
    return '';
  }
  function isRecommendationContext(el) {
    const bad = /(similar|related|recommended|suggested|more jobs|other jobs|jobs you may like|you may also like|people also viewed|featured jobs|recently viewed|sponsored jobs)/i;
    if(el.closest?.('nav,footer,[class*="recommend" i],[class*="similar" i],[class*="related" i],[class*="suggest" i],[class*="sponsored" i],[id*="recommend" i],[id*="similar" i]')) return true;
    let node = el;
    for (let depth = 0; node && depth < 7; depth++, node = node.parentElement) {
      const identity = `${node.id || ''} ${typeof node.className === 'string' ? node.className : ''} ${node.getAttribute?.('aria-label') || ''} ${node.getAttribute?.('data-testid') || ''}`;
      if (bad.test(identity)) return true;
      if (depth < 5 && !['BODY','HTML'].includes(node.tagName)
          && (node.matches?.('section,article,aside,[role="region"]') || /card|recommend|similar|related/i.test(identity))) {
        const heading = [...node.querySelectorAll?.(':scope > h1,:scope > h2,:scope > h3,:scope > h4,:scope > [role="heading"]') || []]
          .filter(isVisible).map(h => (h.innerText || '').trim()).join(' ');
        if (heading && bad.test(heading) && node.contains(el)) return true;
      }
    }
    return false;
  }

  function applyButtonText(el) {
    const labels=[el?.innerText,el?.value,el?.getAttribute?.('aria-label'),el?.title,
      el?.getAttribute?.('data-testid'),el?.getAttribute?.('data-qa'),el?.getAttribute?.('data-cy'),el?.getAttribute?.('data-action'),el?.getAttribute?.('data-control-name'),el?.getAttribute?.('data-automation-id')]
      .filter(Boolean).map(x=>String(x).trim().replace(/\s+/g,' ').slice(0,180));
    return labels.find(x=>isApplyActionLabel(x)||AUTH_APPLY_RE.test(x)||APPLY_ACTION_RE.test(x))||labels[0]||'';
  }

  function isPotentialClickTarget(el) {
    if(!el) return false;
    if(['A','BUTTON','INPUT'].includes(el.tagName)) return true;
    if(el.matches?.('a,button,input[type="button"],input[type="submit"],[role="button"],[onclick],[tabindex]:not([tabindex="-1"])')) return true;
    const identity=`${el.id||''} ${el.className||''} ${el.getAttribute?.('data-testid')||''} ${el.getAttribute?.('data-qa')||''} ${el.getAttribute?.('data-automation-id')||''}`;
    if(/apply|application.?cta|primary.?action/i.test(identity)) return true;
    try { return getComputedStyle(el).cursor==='pointer'; } catch { return false; }
  }

  function resolveClickTarget(el) {
    let node=el;
    for(let depth=0;node&&depth<4;depth++,node=node.parentElement) {
      if(isPotentialClickTarget(node)) return node;
    }
    return null;
  }

  const DETAIL_REGION='[class*="job-detail" i],[class*="jobdetail" i],[data-testid*="job-detail" i],[itemtype*="JobPosting"],[data-automation-id="jobPostingPage"]';
  const CARD_REGION='[class*="job-card" i],[class*="jobcard" i],[class*="job-result" i],[class*="jobresult" i],[data-job-id],[data-jobid]';
  function vacancyId(raw) {
    try {const u=new URL(raw,location.href);return (u.searchParams.get('jobId')||u.searchParams.get('jobid')||u.pathname.match(/\/(jn-\d+-\d+)\/?$/i)?.[1]||'').toLowerCase();} catch {return '';}
  }
  function candidateBelongs(el, app) {
    const detail=el.closest?.(DETAIL_REGION);
    const card=el.closest?.(CARD_REGION);
    if(!card) return true;
    const id=vacancyId(app?.job_url||location.href);
    const cardId=String(card.getAttribute('data-job-id')||card.getAttribute('data-jobid')||'').toLowerCase();
    if(id && cardId) return id===cardId;
    if(detail && (card===detail || !detail.contains(card))) return true;
    if(card.matches?.('[aria-selected="true"],[aria-current="true"],[data-selected="true"],.selected,.active')) return true;
    // A single vacancy card may be the entire detail; do not click arbitrary list cards.
    const cards=queryAllDeep(document,CARD_REGION).filter(c=>isVisible(c)&&!isRecommendationContext(c));
    return cards.length===1 && !card.closest?.('[class*="search-result" i],[class*="job-list" i]');
  }
  function findApplyButton(app=null) {
    if(app && !targetPageMatches(app)) return null;
    // Workday's native resume-first flow remains preferred.
    for(const wdId of ['autofillWithResume','adventureButton','applyManually']) {
      const wdEl=queryAllDeep(document,`[data-automation-id="${wdId}"]`).find(el=>isVisible(el)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&!isRecommendationContext(el)&&candidateBelongs(el,app));
      if(wdEl) return wdEl;
    }

    const selectors=[
      'a','button','input[type="button"]','input[type="submit"]','[role="button"]','[role="link"]','[onclick]',
      '[tabindex]:not([tabindex="-1"])','[aria-label*="apply" i]','[title*="apply" i]',
      '[data-testid*="apply" i]','[data-qa*="apply" i]','[data-cy*="apply" i]','[data-action*="apply" i]',
      '[data-control-name*="apply" i]','[data-automation-id*="apply" i]','[class*="apply" i]','[id*="apply" i]'
    ];
    const raw=queryAllDeep(document,selectors.join(','));
    // Include pointer-driven div/span CTAs used by custom React job boards.
    for(const el of queryAllDeep(document,'div,span')) {
      if(isVisible(el)&&isPotentialClickTarget(el)) raw.push(el);
    }
    const candidates=[...new Set(raw.map(resolveClickTarget).filter(Boolean))].filter(el=>{
      if(!isVisible(el)||el.disabled||el.getAttribute('aria-disabled')==='true'||isRecommendationContext(el)||!candidateBelongs(el,app)) return false;
      const label=applyButtonText(el);
      if(APPLIED_STATE_RE.test(actionText(el))) return false;
      if(/^(submit|send) (your )?(cv|resume|application)$/i.test(label)) return false;
      if(!isApplyActionLabel(label) && !AUTH_APPLY_RE.test(label) && !APPLY_ACTION_RE.test(label) && !/^(?:apply.?button|btn.?apply|apply.?cta)$/i.test(label)) return false;
      // External employer/ATS redirects are valid apply flows, not a reason to reject the CTA.
      if(el.tagName==='A'&&el.href) {
        try { const target=new URL(el.href,location.href); if(!['http:','https:'].includes(target.protocol)) return false; }
        catch { return false; }
      }
      return true;
    });
    if(!candidates.length) return null;
    const score=el=>{
      let n=0;
      const label=norm(applyButtonText(el));
      if(el.getAttribute('data-automation-id')==='autofillWithResume') n+=100;
      if(el.getAttribute('data-automation-id')==='applyManually') n+=35;
      if(/easy apply|one click apply|1 click apply|quick apply/.test(label)) n+=55;
      if(/apply now|apply for this job|apply to this job|apply today/.test(label)) n+=42;
      if(el.id==='apply_button'||/btn-apply|apply.?button/i.test(`${el.id} ${el.className} ${el.getAttribute('data-qa')||''} ${el.getAttribute('data-testid')||''}`)) n+=42;
      if(el.closest('main,[role="main"],article,[data-testid*="job-detail" i],[class*="job-detail" i],[class*="jobDetail" i]')) n+=30;
      if(el.closest(DETAIL_REGION)) n+=65;
      if(el.closest('aside,[role="complementary"]')&&!el.closest(DETAIL_REGION)) n-=15;
      if(AUTH_APPLY_RE.test(label)) n-=5;
      if(el.tagName==='BUTTON'||el.getAttribute('role')==='button') n+=10;
      if(el.tagName==='A'&&el.href) {
        try { const u=new URL(el.href,location.href); if(u.origin!==location.origin) n+=8; if(/apply|application|career|candidate|job/i.test(u.pathname+u.search)) n+=10; } catch {}
      }
      const r=el.getBoundingClientRect(); n+=Math.max(0,12-Math.abs(r.top)/150);
      return n;
    };
    candidates.sort((a,b)=>score(b)-score(a));
    const best=candidates[0], runner=candidates[1];
    if(runner && Math.abs(score(best)-score(runner))<2) {
      const sameHref=best.href && runner.href && normalizedUrl(best.href)===normalizedUrl(runner.href);
      const detail=best.closest(DETAIL_REGION), sameDetail=detail&&detail===runner.closest(DETAIL_REGION);
      const sameLabel=actionNorm(applyButtonText(best))===actionNorm(applyButtonText(runner));
      if(!sameHref && !(sameDetail&&sameLabel)) return null;
    }
    return best||null;
  }

  async function answerQuestionFields(app, options={}) {
    const review=[];
    const bank=app.answer_bank||{};
    const fields=[...findApplicationForm().querySelectorAll('textarea,input[type="text"],select')].filter(el=>!excludedAction(el)&&isVisible(el)&&!el.disabled&&!el.readOnly&&!String(el.value||'').trim() && !el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]'));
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
      if(options.useAiAnswers!==true) {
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

    const invalid=queryAllDeep(scope,'input,textarea,select').filter(el=>isVisible(el)&&!isRecommendationContext(el)
      && !el.closest('[data-automation-id*="skill" i],[data-automation-id="multiSelectContainer"]')
      && !el.disabled&&!el.readOnly
      && ((el.willValidate && !el.checkValidity())
        || (fieldRequired(el) && !['checkbox','radio','file'].includes(el.type) && (!String(el.value||'').trim()||(el.tagName==='SELECT'&&/^(select|choose|please select|--)/i.test(el.selectedOptions?.[0]?.textContent||''))))
        || el.getAttribute('aria-invalid')==='true'
        || (el.getAttribute('aria-required')==='true' && !String(el.value||'').trim() && el.type!=='checkbox' && el.type!=='radio')));
    for(const el of queryAllDeep(scope,'input[aria-required="true"][type="checkbox"],input[aria-required="true"][type="radio"]')) {if(isVisible(el)&&!el.checked&&!isRecommendationContext(el)&&(el.type==='checkbox'||!queryAllDeep(scope,'input[type="radio"]').some(r=>r.name===el.name&&r.checked)))record(el,questionCandidates(el)[0]||labelFor(el)||'Required choice');}
    for(const el of invalid) {
      record(el, questionCandidates(el)[0]||labelFor(el)||el.name||el.id||el.type);
    }

    for(const el of queryAllDeep(scope,'[role="combobox"],[aria-haspopup="listbox"],[role="radiogroup"]')) {
      if(!isVisible(el)||isRecommendationContext(el)||!fieldRequired(el)||el.disabled) continue;
      if(el.getAttribute('role')==='radiogroup') {if(!el.querySelector('[aria-checked="true"],input:checked')) record(el,questionCandidates(el)[0]||'Required radio choice');continue;}
      const val=String(el.value||el.innerText||'').trim();if(!val||/^(select|choose|please select|--)/i.test(val)) record(el,questionCandidates(el)[0]||labelFor(el)||'Required selection');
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
    const already=alreadyAppliedText();
    const hasForm=hasApplicationFields();
    const apply=!hasForm?findApplyButton():null;
    const visibleCount=document.querySelectorAll('input:not([type="hidden"]),textarea,select,button[aria-haspopup="listbox"]').length;
    const fileCount=document.querySelectorAll('input[type="file"],input[data-automation-id="file-upload-input-ref"]').length;
    const formFieldCount=[...document.querySelectorAll('input:not([type="hidden"]):not([type="search"]):not([type="submit"]):not([type="button"]),textarea,select,[role="combobox"],button[aria-haspopup="listbox"]')].filter(isVisible).length;
    return {
      hasForm,
      hasFile:fileCount>0 || hasResumeStage(),
      resumeStage:hasResumeStage(),
      pageUrl:location.href,
      formFieldCount,
      isReviewPage:isReviewPage(),
      applyFound:!!apply,
      applyText:apply?applyButtonText(apply):'',
      applyKey:apply?(apply.getAttribute('data-automation-id')||applyButtonText(apply)||'Apply').trim():'',
      applyHref:apply?.href||'',
      applyKind:apply?(AUTH_APPLY_RE.test(applyButtonText(apply))?'auth_apply':'apply'):'',
      alreadyApplied:!!already,
      alreadyAppliedText:already,
      isConfirmation:!!conf,
      confirmationText:conf,
      isLoginWall:isLoginWall(),
      hasSpinner:hasWorkdaySpinner(),
      pageSignature:getPageSignature(),
      pageError:getPageErrorText(),
      iframeHintUrl:!hasForm&&!apply?findEmbeddedAtsIframe():'',
      ats:detectATS(),
      score:((conf||already)?1000:0)+(hasForm?500+visibleCount:0)+(apply?100:0)
    };
  };

  function fieldRequired(el) {
    const group=el.closest('fieldset,[role="group"],[role="radiogroup"],.field,.form-group,[data-automation-id*="formField"]');
    const labels=[...(el.labels||[]),group?.querySelector('legend,label,[data-automation-id="formLabel"]')].filter(Boolean);
    return !!(el.required||el.getAttribute('aria-required')==='true'||group?.getAttribute('aria-required')==='true'||labels.some(l=>/\*|\brequired\b/i.test(l.innerText||'')&&!/optional/i.test(l.innerText||'')));
  }
  function findOptionalSkip(scope) {
    const candidates=queryAllDeep(scope,'button,[role="button"],a').filter(el=>isVisible(el)&&!el.disabled&&!isRecommendationContext(el)&&/^(skip|skip for now|skip this step|not now)$/i.test(actionText(el))&&!/captcha|otp|verification|consent|attestation/i.test(el.parentElement?.innerText||''));
    return candidates.length===1?candidates[0]:null;
  }
  async function automateStep(app, resume, options={}, step=1) {
    startConfirmationObserver();
    const confBefore=confirmationText();
    if(location.protocol==='http:' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return {status:'needs_review',stage:'target_identity',message:'Unencrypted application page: open its HTTPS version before uploading candidate data.'};
    if(!targetPageMatches(app)) return {status:'needs_review',stage:'target_identity',message:'Application target cannot be verified on this page.'};
    if(confBefore) {
      return {status:'needs_review',stage:'preflight',message:'Existing confirmation detected; no new submission attempted.',confirmation_text:confBefore};
    }
    const ats=detectATS();
    const secBlockers=detectSecurityBlockers();
    if(secBlockers.length) return {status:'needs_review',stage:'preflight',message:secBlockers.join('; '),ats,steps:step};

    const scope=findApplicationForm();
    if(hasResumeStage()&&!resumeInputs(scope).length) {
      const upload=documentUploadAction(scope)||documentUploadAction();
      if(upload && resume?.base64) {
        robustClick(upload);
        for(let i=0;i<8&&!resumeInputs(scope).length;i++)await sleep(250);
        if(!resumeInputs(scope).length&&!resumeInputs().length) return {status:'needs_review',stage:'resume_upload',message:'Upload control opened but no accessible file input was found. Select the document manually.'};
      }
    }
    const aiMapping=await requestAiFieldMappings(app);
    const filled=await fill(app,resume);
    filled.aiMapped=aiMapping.applied||0;
    filled.aiProvider=aiMapping.provider||'';
    filled.aiMappingNote=aiMapping.reason||'';
    for(let pass=0;pass<2;pass++) {
      const previous=getPageSignature();await sleep(350);
      const extra=await fill(app,resume);
      filled.filled+=extra.filled;
      filled.resumeAttached ||= extra.resumeAttached;filled.attachmentResults=[...(filled.attachmentResults||[]),...(extra.attachmentResults||[])];
      if(extra.resumeError) filled.resumeError=extra.resumeError;
      if(!extra.filled && previous===getPageSignature()) break;
    }
    if(filled.resumeError) {
      return {status:'needs_review',stage:'resume_upload',message:filled.resumeError,ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};
    }

    const legalBlockers=detectLegalBlockers();
    if(legalBlockers.length) return {status:'needs_review',stage:'preflight',message:legalBlockers.join('; '),ats,filled:filled.filled,resumeAttached:filled.resumeAttached,steps:step};

    const questionReview=(await answerQuestionFields(app, options)).filter(q=>fieldRequired(q.el));

    const isAutofillUploadScreen=!!document.querySelector('[data-automation-id="autofillWithResumePage"]') || (/autofill with resume/i.test(document.body?.innerText?.slice(0,800)||'') && !!scope.querySelector('input[type="file"],input[data-automation-id="file-upload-input-ref"]'));
    for(const el of resumeInputs(scope)) {
      if(el.closest('.hidden,[hidden]')) continue;
      const ctx=norm(labelFor(el)+' '+(el.parentElement?.parentElement?.innerText||'').slice(0,220));
      const isReq=isAutofillUploadScreen || el.required || el.getAttribute('aria-required')==='true';
      const kind=/\bcv\b|curriculum vitae/i.test(fileContext(el))&&!/resume/i.test(fileContext(el))?'cv':'resume';
      const attached=filled.attachmentResults?.some(a=>a.kind===kind);
      if(isReq && /resume|cv|curriculum|attach|upload|autofill/i.test(ctx) && !el.files?.length && !attached) {
        questionReview.push({el, question:'Resume upload', reason:'Required candidate resume could not be attached or verified.'});
      }
    }

    const submit=findSubmitButton(ats,scope);
    const next=submit?null:findNextButton(ats,scope);
    const skip=!submit&&!next?findOptionalSkip(scope):null;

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
      if(options.autoSubmit!==true) {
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

    if(next || skip) {
      const prevSignature=getPageSignature();
      robustClick(next || skip);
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
    let collapsed=host.__jpCollapsed;
    if(collapsed===undefined){try{collapsed=localStorage.getItem('__jobpilotHudCollapsed')==='1';}catch{collapsed=false;}host.__jpCollapsed=collapsed;try{chrome.storage.local.get('jobpilotHudCollapsed').then(v=>{if(typeof v.jobpilotHudCollapsed==='boolean'&&host.__jpCollapsed!==v.jobpilotHudCollapsed){host.__jpCollapsed=v.jobpilotHudCollapsed;renderBatchHud(host.__jpLatestHud||hud);}}).catch(()=>{});}catch{}}
    host.__jpLatestHud=hud;
    const doneTotal=(hud.submitted||0);
    const pct=hud.total?Math.min(100,Math.round((doneTotal/hud.total)*100)):0;
    const isComplete=!hud.running && hud.remaining===0 && hud.total>0;
    const isPaused=!hud.running && hud.remaining>0;
    const stateLabels={queued:'QUEUED',opening:'OPENING',loading:'LOADING',filling:'FILLING',reviewing:'REVIEWING',submitting:'SUBMITTING',submitted:'APPLIED',already_applied:'ALREADY APPLIED',needs_review:'NEEDS REVIEW',submission_unknown:'UNCONFIRMED',failed:'FAILED',skipped:'SKIPPED'};
    const statusLabel=isComplete?(hud.exceptions?'FINISHED · REVIEW':'COMPLETE'):(stateLabels[hud.jobState] || (hud.running?'RUNNING':'PAUSED'));
    const statusClass=hud.running?'run':(isComplete?'done':'pause');
    const dotColor=hud.running?'#e3bd72':(isComplete?'#5fd49f':'#ff6b78');
    const dotGlow=hud.running?'rgba(227,189,114,.22)':(isComplete?'rgba(95,212,159,.22)':'rgba(255,107,120,.22)');
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const jobHeading=isComplete
      ? `All ${hud.total} job(s) processed`
      : `<b>#${hud.currentNum}</b> ${esc(hud.company?hud.company+' — ':'')}${esc(hud.jobTitle||'Preparing next job…')}`;
    shadow.innerHTML=`<style>
      .card{width:min(316px,calc(100vw - 36px));background:linear-gradient(155deg,#0d233a,#071423);border:1px solid #2b4c6b;border-radius:12px;box-shadow:0 18px 44px rgba(0,0,0,.58);color:#edf2f8;padding:13px 14px;font-size:12px}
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
    const header=shadow.querySelector('.head')||shadow.querySelector('.top')||shadow.querySelector('#jp-toggle')?.parentElement;
    const clamp=(x,y)=>{host.style.right='auto';host.style.bottom='auto';host.style.left=Math.max(0,Math.min(x,innerWidth-host.offsetWidth))+'px';host.style.top=Math.max(0,Math.min(y,innerHeight-host.offsetHeight))+'px';};
    if(!host.__jpPosLoaded) {host.__jpPosLoaded=true; try {chrome.storage.local.get('jobpilotHudPosition').then(v=>{const pos=v.jobpilotHudPosition;if(pos)clamp(pos.x,pos.y);}).catch(()=>{});}catch{} window.addEventListener('resize',()=>{const r=host.getBoundingClientRect();clamp(r.left,r.top);});}
    if(header){header.style.cursor='move';header.style.touchAction='none';header.onpointerdown=e=>{if(e.button!==0||e.target.closest('button'))return;const r=host.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=ev=>clamp(ev.clientX-dx,ev.clientY-dy);const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);const pos=host.getBoundingClientRect();try{chrome.storage.local.set({jobpilotHudPosition:{x:pos.left,y:pos.top}}).catch(()=>{});}catch{}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true});window.addEventListener('pointercancel',end,{once:true});};}
    if(host.style.left){const r=host.getBoundingClientRect();clamp(r.left,r.top);}
    shadow.getElementById('jp-toggle').onclick=()=>{
      host.__jpCollapsed=!collapsed;try{localStorage.setItem('__jobpilotHudCollapsed', collapsed?'0':'1');}catch{}try{chrome.storage.local.set({jobpilotHudCollapsed:!collapsed}).catch(()=>{});}catch{}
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
      city:findBankAnswer(bank,['City']) || locParts.city || '',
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
      if(!message.application) { sendResponse({ok:false,message:'Target application context missing.'}); return; }
      const existing=alreadyAppliedText();
      if(existing) { sendResponse({ok:true,already:true,message:`Already applied: ${existing}`}); return; }
      const apply=findApplyButton(message.application);
      if(!apply) { sendResponse({ok:false,message:'No clear Apply button was found on the target page.'}); return; }
      const security=detectSecurityBlockers();
      if(security.length) {sendResponse({ok:false,message:security.join('; ')});return;}
      const href=apply.href||'';
      if(!robustClick(apply)) {sendResponse({ok:false,message:'Apply control could not be activated.',href});return;}
      sendResponse({ok:true,href,message:`Clicked Apply action (${actionText(apply)||'Apply'}).`});
      return;
    }
    if(message?.type==='JOBPILOT_AUTOMATE_STEP') {
      automateStep(message.application||{},message.resume||null,message.options||{},message.step||1)
        .then(sendResponse).catch(e=>sendResponse({status:'failed',stage:'automation',message:e.message}));
      return true;
    }
  });
})();
