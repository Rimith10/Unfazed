const mongoose=require('mongoose')
const User=require('./models/therapist')
const protect=require('./middleware/authMiddleware')
const router=require('express').Router()
function check(ok,message='Invalid details',status=400){if(!ok)throw Object.assign(new Error(message),{public:true,status})}
function text(s,max=100){check(typeof s==='string'&&s.trim()&&s.length<=max);return s.trim()}
function fields(s,max){return [...new Set(text(s,500).split(',').map(v=>text(v,max)))]}
const {slots,matches,parse}=require('./schedule')
const Client={client:String,name:String,age:Number,city:String,concern:String,history:String,consentAt:Date,consentVersion:String,tags:String,status:String}
const Session={client:String,name:String,service:String,fee:Number,time:Number,duration:Number,buffer:Number,status:String}
const Practice=mongoose.model('Practice',new mongoose.Schema({_id:mongoose.Schema.Types.ObjectId,hours:Object,clients:[Client],sessions:[Session]},{minimize:false,optimisticConcurrency:true}))
const published={isActive:true,isEmailVerified:true,isProfileComplete:true,role:'therapist'}
const visible='name qualification bio specializations languages fee services slug -_id'
router.get('/profiles',async(req,res)=>{
 const {slug,language,fee,when}=req.query
 const filter={...published}
 if(slug)filter.slug=text(slug)
 if(language)filter.languages=text(language,50)
 const bounds=[null,{$lt:500},{$gte:500,$lt:1000},{$gte:1000,$lte:2000},{$gt:2000}]
 if(fee){check(/^[1-4]$/.test(fee));filter.fee=bounds[fee]}
 const people=await User.find(filter).collation({locale:'en',strength:2}).sort({name:1})
 const result=[]
 for(const u of people){
 const profile=await User.findOne({_id:u.id,...published}).select(visible).lean()
 if(!profile)continue
 if(when||slug){
 const p=await Practice.findById(u.id),times=slots(p)
 if(when&&!matches(times,when,req.query.tz))continue
 if(slug)Object.assign(profile,{times,duration:p?.hours?.duration})
 }
 result.push(profile)
 }
 res.json(result)
})
router.use(protect)
router.use((req,res,next)=>{req.user=req.therapist;next()})
router.post('/profile',async({user,body:d},res)=>{
 check(user.role==='therapist','Therapists only',403)
 check(Number.isSafeInteger(+d.fee)&&+d.fee>0&&+d.fee<=100000,'Enter a valid whole rupee fee')
 Object.assign(user,{bio:text(d.bio,1500),qualification:text(d.qualification,200),languages:fields(d.languages,50),specializations:fields(d.specializations),services:fields(d.services),fee:+d.fee,isProfileComplete:true})
 await user.save();res.json({slug:user.slug})
})

async function own(user){
 check(user.role==='therapist','Therapists only',403)
 return await Practice.findById(user.id)||new Practice({_id:user._id})
}
router.post('/hours',async({user,body},res)=>{
 const p=await own(user)
 p.hours=parse(body,check)
 await p.save();res.json({})
})
router.post('/block',async({user,body},res)=>{
 const p=await own(user)
 check(slots(p).includes(+body.time))
 p.hours.blocked.push(+body.time);p.markModified('hours')
 await p.save();res.json({})
})
router.get('/desk',async({user},res)=>{
 const therapist=user.role==='therapist'
 const practices=therapist?[await own(user)]:await Practice.find({'sessions.client':user.id})
 const rows=[]
 for(const p of practices){
 const owner=await User.findById(p.id)
 const mine=s=>therapist||s.client===user.id
 rows.push({slug:owner.slug,owner:owner.name,...(therapist?{hours:p.hours,times:slots(p)}:{}),clients:therapist?p.clients:[],sessions:p.sessions.filter(mine)})
 }
 res.json(rows)
})
router.post('/book',async(req,res)=>{
 const {user,body:d}=req
 check(user.role==='client','Client login required',403)
 const owner=await User.findOne({...published,slug:text(d.slug)})
 check(owner&&owner.services.includes(d.service),'Service unavailable',404)
 const p=await Practice.findById(owner.id)
 check(slots(p).includes(+d.time),'Slot unavailable. Refresh and choose another.',409)
 let record=p.clients.find(c=>c.client===user.id)
 if(!record){
 check(d.consent==='on'&&Number.isInteger(+d.age)&&+d.age>=18&&+d.age<=120,'Complete intake and consent')
 p.clients.push({client:user.id,name:user.name,age:+d.age,city:text(d.city),concern:text(d.concern,1500),history:text(d.history,1500),consentAt:new Date(),consentVersion:'demo-v1',tags:'',status:'active'})
 }else record.status='active'
 const {duration,buffer}=p.hours
 p.sessions.push({client:user.id,name:user.name,service:d.service,fee:owner.fee,time:+d.time,duration,buffer,status:'confirmed'})
 await p.save();res.json({id:p.sessions.at(-1).id})
})

router.post('/client',async({user,body:d},res)=>{
 const p=await own(user),c=p.clients.find(c=>c.client===d.client)
 check(c,'Unknown client',404)
 check(['active','archived'].includes(d.status)&&typeof d.tags==='string'&&d.tags.length<=150)
 c.status=d.status;c.tags=d.tags
 await p.save();res.json({})
})
router.post('/outcome',async({user,body:d},res)=>{
 const p=await own(user),s=p.sessions.id(text(d.id))
 check(s&&s.status==='confirmed'&&['cancelled','completed','no-show'].includes(d.status),'Invalid appointment')
 check(d.status==='cancelled'||s.time<=Date.now(),'Session has not started yet')
 s.status=d.status;await p.save();res.json({})
})
module.exports={router,Practice,User,check,text}
