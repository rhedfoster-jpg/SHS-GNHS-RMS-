const modules = {
  personal: {name:'Personal Data', short:'Personal data', icon:'person', fields:[['name','Full name'],['email','Email'],['phone','Phone'],['address','Address']]},
  employment: {name:'Work Experience', short:'Work', icon:'briefcase', fields:[['position','Position'],['department','Department'],['status','Employment status'],['date','Date appointed','date']]},
  education: {name:'Educational Background', short:'Education', icon:'cap', fields:[['degree','Degree / qualification'],['institution','Institution'],['year','Year completed','number']]},
  eligibility: {name:'Eligibility & Licenses', short:'Eligibility', icon:'award', fields:[['title','Eligibility / license'],['issuer','Issuing body'],['date','Date issued','date'],['expiry','Expiry date','date']]},
  training: {name:'Training & Development', short:'Training', icon:'book', fields:[['title','Training title'],['provider','Provider'],['date','Date completed','date'],['hours','Hours','number']]},
  performance: {name:'Individual Performance Commitment and Review Form (IPCRF)', short:'Performance', icon:'chart', fields:[['period','Review period'],['rating','Rating'],['date','Review date','date']]},
  leave: {name:'Leave Applications', short:'Leave', icon:'clock', workflow:['Approved','Rejected'], fields:[['type','Leave type'],['start','Start date','date'],['end','End date','date'],['notes','Reason']]},
  sf2: {name:'SF2 Submissions', short:'SF2', icon:'calendar', workflow:['Approved','Returned'], fields:[['period','Reporting period'],['section','Section'],['reference','Submission reference'],['notes','Notes']]},
  sf6: {name:'SF6 Submissions', short:'SF6', icon:'calendar', workflow:['Approved','Returned'], fields:[['period','Reporting period'],['section','Track / Strand'],['notes','Notes']]},
  travel: {name:'Travel Clearances', short:'Travel', icon:'file', workflow:['Approved'], fields:[['destination','Destination'],['start','Departure date','date'],['end','Return date','date'],['purpose','Purpose']]},
  clearance: {name:'School Clearances', short:'School clearance', icon:'award', workflow:['Approved'], fields:[['purpose','Purpose'],['date','Requested date','date'],['reference','Reference'],['notes','Notes']]},
  service: {name:'Service Credits', short:'Service credits', icon:'clock', fields:[['period','Service period'],['date','Date earned','date'],['credits','Credits earned','number'],['reference','Reference'],['notes','Notes']]},
  documents: {name:'Download Forms', short:'Documents', icon:'file', fields:[['title','Document title'],['reference','Reference number'],['date','Date recorded','date'],['notes','Notes']]}
};
module.exports = modules;
