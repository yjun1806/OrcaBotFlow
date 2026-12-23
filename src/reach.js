// 꺼진 컴퓨터 하나를 기다리느라 다른 컴퓨터의 봇까지 멈춰 보이지 않게 한다.
let down = new Set()
let trying = new Set()
const without = (set, host) => new Set([...set].filter((item) => item !== host))

/** 한 컴퓨터를 읽는다. 한 번 실패하면 다음부터는 기다리지 않고 바로 실패로 알리며, 뒤에서 응답을 확인해 돌아오면 다시 읽는다. */
export const reach = async (host, run, knock) => {
  if (host && down.has(host)) {
    if (!trying.has(host)) {
      trying = new Set([...trying, host])
      knock().then(() => { down = without(down, host) }, () => {}).finally(() => { trying = without(trying, host) })
    }
    throw new Error('연결되지 않은 컴퓨터입니다')
  }
  try {
    return await run()
  } catch (error) {
    if (host) down = new Set([...down, host])
    throw error
  }
}
