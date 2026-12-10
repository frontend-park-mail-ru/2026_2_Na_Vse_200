state.ids = { '10': true, '20': false }
changes = { ids: { '10': false } }
const nextState = { ...state, ...changes }
console.log(nextState)