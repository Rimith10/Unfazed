const { DateTime } = require('luxon')
async function revenue(Practice, id, now = new Date()) {
  const today = DateTime.fromJSDate(now,{zone:'Asia/Kolkata'}).setLocale('en-IN')
  const rows = await Practice.aggregate([
    {$match:{_id:id}},
    {$project:{'payments.amount':1,'payments.net':1,'payments.platformFee':1,'payments.paidAt':1,'payments.status':1}},
    {$unwind:'$payments'},
    {$match:{'payments.status':'paid','payments.paidAt':{$lte:now}}},
    {$group:{
      _id:{$dateToString:{date:'$payments.paidAt',format:'%Y-%m-%d',timezone:'+05:30'}},
      gross:{$sum:'$payments.amount'},fees:{$sum:'$payments.platformFee'},net:{$sum:'$payments.net'}
    }}
  ])
  function totals(prefix) {
    const result = {gross:0,fees:0,net:0}
    for (const row of rows) if (row._id?.startsWith(prefix))
      for (const key of Object.keys(result)) result[key] += row[key]
    return result
  }
  function series(unit,count) {
    return Array.from({length:count},(_,i)=>{
      const d = today.startOf(unit).minus({[unit]:count-i-1})
      return {start:d.toMillis(),label:d.toFormat(unit==='day'?'d':'MMM'),
        title:d.toFormat(unit==='day'?'d MMM yyyy':'MMM yyyy'),
        ...totals(d.toFormat(unit==='day'?'yyyy-MM-dd':'yyyy-MM'))}
    })
  }
  return {total:totals(''),week:series('day',7),month:series('month',6)}
}
module.exports = revenue
