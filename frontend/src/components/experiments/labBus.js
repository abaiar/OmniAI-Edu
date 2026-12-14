// 实验工作台与全局智能体（FloatingAgent）之间的轻量通信总线
const listeners = {}

export function on(event, handler) {
  if (!listeners[event]) listeners[event] = new Set()
  listeners[event].add(handler)
  return () => listeners[event]?.delete(handler)
}

export function emit(event, payload) {
  listeners[event]?.forEach(handler => handler(payload))
}
