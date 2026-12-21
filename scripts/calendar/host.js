// One calendar per authenticated shell. No network messages or document reloads.
window.RGCalendar = (() => {
  const events = new EventTarget()
  const commands = new EventTarget()
  let promise, api, node
  function deliver(bus, source, data) {
    if (!data?.type) return
    const event = Object.assign(new Event(bus===commands?'calendar-command':'calendar'), {source, origin:location.origin, data})
    bus.dispatchEvent(event)
  }
  const link = {
    get api(){ return api },
    get root(){ return node?.shadowRoot },
    on: (type,fn,opts)=>events.addEventListener(type,fn,opts),
    off: (type,fn,opts)=>events.removeEventListener(type,fn,opts),
    send(data){ deliver(commands, window, data) },
    mount(element, url) {
      if (promise) return promise
      node = element
      promise = import('__CALENDAR_ENTRY__').then(module=>module.mount({
        node, url:new URL(url, location.href), commands,
        connect(features){ api=features },
        notify(data){ deliver(events,api,data) }
      })).then(()=>{
        node.dispatchEvent(new Event('calendar-mounted'))
        return api
      }).catch(e=>{console.error('RG calendar mount failed',e);throw e})
      return promise
    },
    selectedDay(){return api?.__minkaGetSelectedDayState?.()},
    openStats(opts){return api?.openStatsModal(opts)},
    closeStats(){return api?.closeStatsModal()},
    layout(data,commit){return api?.__minkaHostLayout(data,commit)}
  }
  return Object.freeze(link)
})()
