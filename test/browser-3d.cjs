// Preview integration regression. Instrument the running engine only inside this test tab.
const { chromium } = require("/usr/local/lib/node_modules/playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
    ],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 752, height: 408 },
      hasTouch: true,
    });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (s) => {
      if (s.type() === "error" && !s.text().includes("CONTEXT_LOST"))
        errors.push(s.text());
    });
    await p.goto("http://localhost:5173");
    await p.getByRole("button", { name: "대전 시작", exact: true }).waitFor();
    await p.evaluate(async () => {
      const res = performance
        .getEntriesByType("resource")
        .find((r) => r.name.includes("/game/engine.ts"));
      const { Match } = await import(res.name);
      const step = Match.prototype.step;
      Match.prototype.step = function (dt) {
        if (this !== window.matchUnderTest) {
          window.matchUnderTest = this;
          this.ai = false;
        }
        step.call(this, dt);
      };
      window.runSeconds = (s) => {
        for (let j = 0; j < s * 120; j++) window.matchUnderTest.step(1 / 120);
      };
    });
    for (let k = 0; k < 3; k++) {
      if(process.env.FIGHTER_TEST !== undefined && Number(process.env.FIGHTER_TEST)!==k) continue;
      await p.setViewportSize(k===0?{width:1024,height:590}:k===1?{width:752,height:408}:{width:390,height:740});
      await p.locator(".fighter-card").nth(k).click();
      await p.getByRole("button", { name: "대전 시작", exact: true }).click();
      await p.waitForFunction(
        (k) =>
          window.matchUnderTest?.space &&
          window.matchUnderTest.fighters[0].kind === k,
        k,
      );
      await p.locator(".world-loading").waitFor({ state: "hidden" });
      const sceneInfo = await p.evaluate(async () => {
        const rr = performance
          .getEntriesByType("resource")
          .find((r) => r.name.includes("react-three_fiber.js"));
        const mod = await import(rr.name);
        const state = mod._roots
          .get(document.querySelector("canvas"))
          .store.getState();
        let skins = 0;
        state.scene.traverse((o) => {
          if (o.isSkinnedMesh) skins++;
        });
        return {
          skins,
          draws: state.gl.info.render.calls,
          w: state.gl.domElement.width,
          arm: state.scene.getObjectByName('upperarmr')?.quaternion.toArray(),
        };
      });
      assert(sceneInfo.skins >= 10);
      const glb=fs.readFileSync('public/models/'+['Knight','Rogue_Hooded','Rogue'][k]+'.glb');
      const source=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
      const bind=source.nodes.find(n=>n.name==='upperarm.r').rotation;
      assert(sceneInfo.arm && 1-Math.abs(bind.reduce((dot,v,i)=>dot+v*sceneInfo.arm[i],0))>.0003,'입장 시 대기 동작이 바인드 자세를 벗어나야 해요');
      console.log("GLB 스킨 및 실제 3D 그리기", k, sceneInfo);
      await p.waitForSelector('.fight-title',{state:'hidden'});
      const capture=await p.context().newCDPSession(p);
      const picture=await capture.send('Page.captureScreenshot',{format:'jpeg',quality:86});
      fs.writeFileSync('/tmp/opencode/verified-battle-'+k+'.jpg',Buffer.from(picture.data,'base64'));
      await capture.detach();
      if(k===2){await p.setViewportSize({width:390,height:740});assert(await p.evaluate(()=>[...document.querySelectorAll('.skill,.joystick,.hud')].every(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})));console.log('세로 화면 조작 영역 확인')}
      await p.keyboard.down("ArrowRight");
      await p.waitForFunction(
        () => window.matchUnderTest.fighters[0].state === "WALK",
      );
      await p.keyboard.up("ArrowRight");
      await p.keyboard.press("w");
      await p.waitForFunction(() => window.matchUnderTest.fighters[0].y > 1);
      await p.evaluate(() => window.runSeconds(1.3));
      assert.equal(
        await p.evaluate(() => window.matchUnderTest.fighters[0].y),
        0,
      );
      if (k !== 0) {
        const session = await p.context().newCDPSession(p),
          jo = await p.locator(".joystick").boundingBox(),
          he = await p.locator(".skill.heavy").boundingBox(),
          finger = {
            id: 1,
            x: jo.x + jo.width * 0.8,
            y: jo.y + jo.height * 0.5,
          };
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [finger],
        });
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [
            finger,
            { id: 2, x: he.x + he.width / 2, y: he.y + he.height / 2 },
          ],
        });
        assert(
          await p.evaluate(() => {
            const f = window.matchUnderTest.fighters[0];
            return f.move > 0.2 && f.heavyCd > 0;
          }),
        );
        await session.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await p.evaluate(() => window.runSeconds(1.5));
        console.log(k===1?'가로 동시 터치 확인':'세로 동시 터치 확인');
      }
      await p.evaluate(() => {
        const m = window.matchUnderTest,
          [a, b] = m.fighters;
        a.x = 430;
        b.x = 495;
        b.hp = 2;
        window.runSeconds(0.2);
      });
      await p.keyboard.press("j");
      await p.evaluate(() => window.runSeconds(1.6));
      await p.waitForSelector(".punish-key");
      assert.equal(
        await p.evaluate(() => window.matchUnderTest.phase),
        "PUNISHING_AVAILABLE",
      );
      await p.evaluate(() => {
        const [a, b] = window.matchUnderTest.fighters;
        a.x = 60;
        b.x = 1030;
      });
      await p.getByRole("button", { name: "마무리 공격" }).click();
      await p.evaluate(() => window.runSeconds(2.15));
      await p.waitForSelector(".punish-key");
      assert(!(await p.evaluate(() => window.matchUnderTest.over)));
      await p.evaluate(() => {
        const [a, b] = window.matchUnderTest.fighters;
        a.x = 490;
        b.x = 557;
      });
      await p.keyboard.press("p");
      await p.evaluate(() => window.runSeconds(0.42));
      assert.equal(
        await p.evaluate(() => window.matchUnderTest.phase),
        "PUNISHING",
      );
      await p.waitForTimeout(240);
      if (k === 0) {
        const s = await p.context().newCDPSession(p);
        const img = await s.send("Page.captureScreenshot", {
          format: "jpeg",
          quality: 85,
        });
        fs.writeFileSync(
          "/tmp/opencode/finishing.jpg",
          Buffer.from(img.data, "base64"),
        );
      }
      await p.evaluate(() => window.runSeconds(2.4));
      await p.getByRole("button", { name: "다시 대전" }).click();
      await p.waitForFunction(
        () =>
          window.matchUnderTest.phase === "FIGHTING" &&
          window.matchUnderTest.fighters[1].hp === 60 &&
          window.matchUnderTest.space,
      );
      assert.equal(
        await p.evaluate(() => window.matchUnderTest.finalHit),
        false,
      );
      if(k===2){const verdict=await p.evaluate(()=>{const m=window.matchUnderTest;m.ai=true;m.onSound=()=>{};window.runSeconds(150);return [m.phase,m.winner]});assert.deepEqual(verdict,['FINISHED',1]);await p.getByRole('heading',{name:'대전 패배'}).waitFor();console.log('AI 대전: 체력 60부터 컴퓨터 마무리와 패배까지 확인');}
      else
      await p.getByRole("button", { name: "일시 정지" }).click();
      await p.getByRole("button", { name: "캐릭터 선택으로" }).focus();
      await p.keyboard.press('Enter');
      await p.locator('.fighter-card').first().waitFor();
      console.log(
        "이동·점프·기본 명중·다운·마무리 빗나감·재시도 명중·결과·재대전 확인",
        k,
      );
    }
    assert.deepEqual(errors, []);
    console.log("브라우저 실행 오류 없음");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
