const test = require('node:test')
const assert = require('node:assert/strict')
const intake = require('./src/services/intake')
const revenue = require('./src/services/revenue')
const {aggregate} = require('mingo')
const notices = require('./src/services/notifications')
const {deliver} = require('./src/services/mailQueue')
const {Practice} = require('./src/practice')
test('Published questions enforce format, required answers and revision',()=>{
  const p = new Practice()
  p.intakeFields = intake.normalize(['Preferred name',{type:'radio',label:'Language',required:true,options:['English','Hindi']},{type:'checkbox',label:'Confirm',required:true}])
  const d = {fields:JSON.parse(JSON.stringify(intake.fields(p))),answer1:'Hindi',answer2:'on'}
  assert.equal(intake.answers(p,d)[1].value,'Hindi')
  for(const invalid of [{answer1:''},{answer1:'OTHER'},{answer2:''},{fields:[]}])
    assert.throws(()=>intake.answers(p,{...d,...invalid}))
  assert.throws(()=>intake.normalize([{type:'dropdown',required:false,label:'Pick',options:['a','a']}]))
})
test('Indian midnight, future and unpaid entries, zero-filled periods and historic totals',async()=>{
  const payment = {status:'paid',amount:150000,platformFee:7500,net:142500,paidAt:new Date('2026-12-31T18:30:00Z')}
  const practice = {_id:1,payments:[payment,{...payment,status:'pending'},{...payment,status:'review'},
    {...payment,paidAt:new Date('2025-05-01')},{...payment,paidAt:new Date('2027-02-01')}]}
  const result = await revenue({aggregate:p=>aggregate([practice,{...practice,_id:2}],p)},1,new Date('2026-12-31T19:00:00Z'))
  assert.equal(result.total.net,285000)
  assert.equal(result.week.length,7)
  assert.equal(result.month.length,6)
  for(const rows of [result.week,result.month]){
    assert.equal(rows.at(-1).gross,150000)
    assert.equal(rows.at(-1).fees,7500)
    assert.equal(rows.at(-1).net,142500)
    assert.equal(rows.at(-2).net,0)
    assert.match(rows.at(-1).title,/Jan 2027/)
  }
})
test('Opt-in only, no sensitive fields, no cancelled reminder, inactive users skipped',async()=>{
  const p=new Practice({sessions:[{client:'123',name:'Private',status:'confirmed',time:Date.now()+90000000}]})
  const s=p.sessions[0]
  notices.booked(p,s)
  assert(!p.events.some(e=>e.mailStatus))
  s.emailUpdates=true
  notices.booked(p,s)
  assert.equal(p.events.at(-1).mailStatus,'queued')
  const models={User:{exists:async()=>true,findOne:()=>({select:async()=>({email:'test@example.invalid'})})}}
  const sent=[]
  const send=async m=>sent.push(m)
  const reminder=p.events.at(-1)
  assert.equal(+reminder.due,s.time-86400000)
  await deliver(models,p,p.events.at(-2),send)
  assert.equal(sent.length,1)
  assert(!sent[0].text.includes('Private'))
  s.status='cancelled'
  notices.outcome(p,s)
  assert.equal(await deliver(models,p,reminder,send),'skipped')
  models.User.exists=async()=>false
  assert.equal(await deliver(models,p,p.events.at(-1),send),'skipped')
  assert.equal(sent.length,1)
})
test('Sharing uses escaped public fields and rejects unsafe slugs',async()=>{
  const share = require('./src/services/share')({findOne:()=>({select:()=>({lean:async()=>({name:'A <B>',bio:'"><script>'})})})},{})
  const res={type(){return this},send(html){this.html=html},sendStatus(n){return n}}
  await share({params:{slug:'a-b'}},res)
  assert.match(res.html,/og:title/)
  assert(!res.html.includes('<script>'))
  assert.equal(await share({params:{slug:'../x'}},res),404)
})
test('Queue claims a due opening once and marks it sent without contacting Brevo', async()=>{
  const p=new Practice({events:[{client:'id',title:'A slot opened',mailStatus:'queued',retryAt:new Date(0),attempts:0}]})
  let claimed=false, done=false
  p.save=async()=>{claimed=true}
  const jobs={
    find:()=>({select:()=>[]}),
    findOne:()=>({select:async()=>claimed?null:p}),
    updateOne:async(q,u)=>{
      assert.equal(q.events.$elemMatch.attempts,1)
      assert.equal(u.$set['events.$.mailStatus'],'sent')
      done=true
    }
  }
  const User={exists:async()=>true,findOne:()=>({select:async()=>({email:'test@example.invalid'})})}
  await require('./src/services/mailQueue').tick({Practice:jobs,User},async()=>{assert(claimed)})
  assert(done)
})
