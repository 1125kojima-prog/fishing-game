// ホテルの掲示板（大型ボート釣り・釣り大会の広告）
(function (root) {
  root.GameUI.bulletin = app => {
    const D = root.GameData, C = root.GameCore, Q = root.GameQuest, Wd = root.GameWorld, Tn = root.GameTournament;
    const { $ } = root.GameUI.common;
    function bigBoatState() {
      const fee = C.BIGBOAT_FEE, minPower = C.byId(D.LOCATIONS, 'offshore').minPower;
      const noRod = false, noCoin = app.state.coins < fee;
      return { fee, minPower, noRod, noCoin, ok: !noRod && !noCoin };
    }
    const posterHtml = (h, lines) => '<div class="poster"><h3>' + h + '</h3>' + lines.map(l => '<p>' + l + '</p>').join('') + '</div>';
    const note = t => t ? '<p class="note">' + t + '</p>' : '';
    function renderBulletin() {
      const state = app.state, body = $('bulletin-body'), go = $('btn-bulletin-go'), ad = state.ad;
      go.hidden = true;
      let html = '';
      Q.ensure(state);
      html += posterHtml('📋 今日の依頼', state.quests.map(q => (q.done ? '✅ ' : '⬜ ') + Q.describe(q) + (q.n > 1 ? `（${q.got}/${q.n}）` : '') + `<br><small>${q.hint ? 'ヒント: ' + q.hint.bait + '／' + q.hint.time + 'がねらい目　' : ''}ごほうび ${q.coins}コイン・経験値+${q.exp}</small>`));
      const ar = C.anglerRank(state);
      if (state.exam) html += posterHtml('🎓 昇格試験（受験中）', [Q.describeExam(state.exam), `<small>ヒント: ${state.exam.hint.bait}／${state.exam.hint.time}がねらい目</small>`, '合格すると世界ランクが上がり、釣り人ランクが先へ進めます']);
      else if (ar.waiting) { html += posterHtml('🎓 昇格試験', [`釣り人ランク${ar.rank}→${ar.rank + 1} に上がるには試験があります`, `指定の魚を、受けた日を入れて${Q.EXAM_DAYS}日のうちに釣れば合格！（時間切れでも、またすぐ受けられます）`]) + `<p style="text-align:center"><button id="btn-exam">試験を受ける</button></p>`; }
      else if (state.examNote) html += note(state.examNote);
      { const open = Q.npcAvailable(state), act = Q.NPCS.filter(n => (Q.npcStatus(state, n.id) || {}).status === 'active'), fin = Q.NPCS.filter(n => (Q.npcStatus(state, n.id) || {}).status === 'done');
        if (act.length || open.length || fin.length) html += '<div class="poster"><h3>💬 町の人からの依頼</h3>'
          + act.map(n => { const st = state.npc[n.id]; return `<p><b>${n.name}</b>（受けている）<br>${Q.npcDescribe(n)}${n.n > 1 ? `（${st.got}/${n.n}）` : ''}</p>`; }).join('')
          + open.map(n => `<p><b>${n.name}</b>「${n.ask}」<br><small>${Q.npcDescribe(n)} ／ ごほうび ${n.coins}コイン・経験値+${n.exp}${n.bait ? '・' + C.byId(D.BAITS, n.bait[0]).name + n.bait[1] + '個' : ''}</small><br><button class="npc-accept" data-id="${n.id}">受ける</button></p>`).join('')
          + (fin.length ? `<p><small>✅ 解決ずみ: ${fin.map(n => n.name).join('・')}</small></p>` : '') + '</div>'; }
      { const rs = Q.nushiRumors(state); if (rs.length) html += posterHtml('👑 主のうわさ', rs.map(r => `<b>${r.who}</b>「${r.text}」`)); }   // #20
      if (state.event) html += note('いま釣り大会の開催中です！');
      if (state.entry) html += posterHtml('🏆 参加登録ずみ', [`${Wd.areas[state.entry.area].name} ${Tn.KIND_NAME[state.entry.kind]}大会`, `開催: Day ${state.entry.day} の朝6:00〜18:00 に自動で会場へ向かいます（夜はホテルで眠ってね）`]);
      if (!ad) { body.innerHTML = html + '<p>いまは新しい広告がありません。時間がたつと貼られるかも？</p>'; body.querySelectorAll('.npc-accept').forEach(x => { x.onclick = () => { if (Q.acceptNpc(state, x.dataset.id)) { app.save(); renderBulletin(); } }; }); const eb = $('btn-exam'); if (eb) eb.onclick = () => { Q.startExam(state); app.save(); renderBulletin(); }; return; }
      if (ad.type === 'bigboat') {
        const b = bigBoatState();
        html += posterHtml('⚓ 大型ボート釣りツアー ⚓', ['沖合の大物を狙おう！<br>マダイ・ヒラメ・ブリ・カツオ・クロマグロ', `参加費 ${b.fee}コイン ／ ロッドはどれでもOK（強いロッドほど大物に強い）<br>※この時間帯だけの募集`])
          + (b.noRod ? note('いまのロッドでは参加できません（パワーの強いロッドを買おう）') : b.noCoin ? note('コインが足りません') : '');
        go.hidden = false; go.textContent = '出発する'; go.disabled = !b.ok; go.onclick = () => {
          const s = bigBoatState(); if (!s.ok) return;
          state.coins -= s.fee; state.ad = null; const from = app.baseAreaId(), bb = Wd.areas.sand.bigBoat; app.switchArea('sand', bb.x, bb.y); app.game.big = true; app.game.bigFrom = from;
          $('bulletin-overlay').hidden = true; app.save(); app.renderHud(); app.say('大型ボートで沖合へ出港！ 向きを変えてキャスト。戻るときは「もどる」', 7);
        };
      } else {
        const a = Wd.areas[ad.area];
        html += posterHtml(`🏆 ${a.name} 釣り大会（${Tn.KIND_NAME[ad.kind]}）`, [Tn.KIND_RULE[ad.kind], `開催: 参加登録の翌朝 6:00〜18:00（半日）／会場: ${a.name}エリア`,
          `賞金 1位${Tn.PRIZES[0]}・2位${Tn.PRIZES[1]}・3位${Tn.PRIZES[2]}コイン（参加賞${Tn.PARTICIPATION}）<br>参加は自由です。ボットの釣り人たちと競おう！`]);
        go.hidden = false; go.textContent = state.entry ? '登録ずみ' : '参加登録する（無料）'; go.disabled = !!state.entry || !!state.event;
        go.onclick = () => { if (state.entry || state.event) return; state.entry = { kind: ad.kind, area: ad.area, day: state.day + 1 }; state.ad = null; app.save(); renderBulletin(); app.say('大会に参加登録した！ 明日の朝6時に会場へ向かう（夜はホテルで眠ろう）', 6); };
      }
      body.innerHTML = html;
      body.querySelectorAll('.npc-accept').forEach(x => { x.onclick = () => { if (Q.acceptNpc(state, x.dataset.id)) { app.save(); renderBulletin(); } }; });
      const eb = $('btn-exam'); if (eb) eb.onclick = () => { Q.startExam(state); app.save(); renderBulletin(); };
    }
    $('btn-bulletin').onclick = () => { if (app.paused() || app.game.fs.phase !== 'idle') return; renderBulletin(); $('bulletin-overlay').hidden = false; };
    $('btn-bulletin-close').onclick = () => { $('bulletin-overlay').hidden = true; };
    return { renderBulletin };
  };
})(window);
