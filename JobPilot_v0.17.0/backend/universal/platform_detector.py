"""Deterministic ATS/platform detection for JobPilot."""
from urllib.parse import urlparse
import re

RULES = [
 ("workday",("myworkdayjobs.com","workday.com"),"Workday","global","dedicated"),
 ("greenhouse",("greenhouse.io","boards.greenhouse.io"),"Greenhouse","global","dedicated"),
 ("lever",("lever.co","jobs.lever.co"),"Lever","global","dedicated"),
 ("icims",("icims.com","careers.icims.com"),"iCIMS","global","adapter_or_generic"),
 ("smartrecruiters",("smartrecruiters.com",),"SmartRecruiters","global","dedicated"),
 ("ashby",("ashbyhq.com",),"Ashby","global","dedicated"),
 ("taleo",("taleo.net",),"Oracle Taleo","global","generic"),
 ("successfactors",("successfactors.com",),"SAP SuccessFactors","global","generic"),
 ("jobvite",("jobvite.com",),"Jobvite","global","generic"),
 ("naukri",("naukri.com",),"Naukri","IN","generic"),
]
def detect_platform(url: str, page_title: str = "") -> dict:
    parsed=urlparse(url if "://" in url else "https://"+url)
    host=(parsed.hostname or "").lower()
    for key,domains,name,region,mode in RULES:
        if any(host==d or host.endswith("."+d) for d in domains):
            return {"platform_id":key,"platform":name,"region":region,"mode":mode,"confidence":"high","host":host}
    title=(page_title or "").lower()
    if "workday" in title:
        return {"platform_id":"workday","platform":"Workday","region":"global","mode":"dedicated","confidence":"medium","host":host}
    return {"platform_id":"generic","platform":"Unknown / company career site","region":"unknown","mode":"adaptive_generic","confidence":"low","host":host}
