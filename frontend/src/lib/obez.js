// "Obez Hoca": the house coach. He has tried every diet there is, so he knows what goes wrong,
// and the joke is always on him, never on the person reading. Each tip is picked from what
// today actually looks like (water, protein, calories, the workout, steps, the hour); a tap
// shows the next one.

/** Every tip that fits today, most useful first: [key, ...args] like t() takes. */
export function obezTips({ hour = 12, goal = null, eaten = {}, goals = {}, water = 0, steps = 0, workoutDue = false, workoutDone = false, allDone = false }) {
  const out = []
  const kcal = Number(eaten.kcal) || 0, protein = Number(eaten.protein) || 0
  if (allDone) out.push(['All done today. I am proud of you. I will celebrate with a salad. Probably.'])
  if (workoutDue && !workoutDone) out.push(['Your workout is waiting. Even I did the first set. Then I had a snack, but still.'])
  if (goals.kcal && kcal > goals.kcal + 100) out.push(['You are past today\'s calories. No drama: a walk after dinner evens it out. I would know.'])
  if (goals.kcal && hour >= 20 && kcal < goals.kcal * 0.5 && goal !== 'gain') out.push(['Do not skip dinner to win the day. Go to bed hungry and the fridge gets raided at 2 AM. Been there.'])
  if (goal === 'gain' && goals.kcal && kcal < goals.kcal * 0.7 && hour >= 14) out.push(['Building muscle takes food. For once you came to the right coach.'])
  if (goals.water && water < goals.water * (hour < 14 ? 0.3 : 0.6)) out.push(['Drink a glass of water. I used to count cola as water. It does not count.'])
  if (goals.protein && protein < goals.protein * (hour < 15 ? 0.3 : 0.7)) out.push(['{0} g of protein to go. Eggs, chicken, yoghurt. Trust me, I have tasted them all.', Math.max(0, Math.round(goals.protein - protein))])
  if (goals.steps && steps < goals.steps && hour >= 12) out.push(['{0} steps to go. Walk to the shop, just not past the bakery.', Math.round(goals.steps - steps)])
  if (hour < 11) out.push(['A breakfast with protein keeps you full until lunch. Toast on its own does not. Do not ask how I know.'])
  if (hour >= 21) out.push(['Sleep well tonight. Tired people eat more. That is science, and also my life story.'])
  out.push(['Sugar is not a food group. I checked twice.'])
  out.push(['Slow is fine. I have been on a diet for twelve years, so I am the expert on patience.'])
  out.push(['Weigh in on the weekend, not every morning. The scale and I are not friends either.'])
  return out
}
