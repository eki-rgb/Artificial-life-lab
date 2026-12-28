"""Run against npm start, optionally loading the standalone HTML as the HTTP response."""
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("GENESIS_URL", "http://127.0.0.1:5173/")
SHOTS = os.environ.get("SHOTS")
CLASSIC = bool(os.environ.get("CLASSIC"))
URL = BASE + "?classic" if CLASSIC else BASE
VIEWPORTS = [(320,568),(375,667),(430,915),(568,320),(667,375),(760,380),(820,1180),
             (851,390),(915,412),(940,768),(1100,720),(1280,720),(1366,768),
             (1440,851),(1512,982),(1920,1080)]
errors = []


def shot(name):
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / (name + ".png")))


def tick():
    return int(page.inner_text("#time"))


def check_page():
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("dialog").evaluate("d=>!d.open || d.scrollWidth<=d.clientWidth+1")
    assert not errors, errors


def check_layout():
    for w,h in VIEWPORTS:
        page.set_viewport_size({"width":w, "height":h})
        check_page()
        overlap = page.evaluate("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect()
          const ids=['.top','.toolbox','.zoom','.timebar','.ruler','#mobileStats']
          let issues=[]
          if(innerWidth>=850 && innerHeight>=720 && document.querySelector('aside').scrollHeight>rect('aside').height) issues.push('panel scroll')
          for(const [i,key] of ids.entries()){
            const a=rect(key)
            if(!a.width)continue
            if(a.left<0||a.right>innerWidth||a.bottom>innerHeight||a.top<rect('header').bottom)issues.push(key+' clip')
            for(const other of ids.slice(i+1)){
              const b=rect(other)
              if(Math.max(a.left,b.left)<Math.min(a.right,b.right)&&Math.max(a.top,b.top)<Math.min(a.bottom,b.bottom))issues.push(key+' '+other)
            }
          }
          return issues
        }""")
        assert not overlap, (w,h,overlap)
    page.set_viewport_size({"width":1366, "height":768})
    print("PASS", len(VIEWPORTS), "viewport layouts")


def open_page(name):
    page.locator('button[data-page="'+name+'"]:visible').first.click()
    expect(page.locator("dialog")).to_be_visible()
    check_page()


def close():
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).not_to_be_visible()


def click_cell():
    # Hit-test on the rendered frame without reading application state.
    x,y = page.evaluate("""()=>{
      const c=document.querySelector('#sea'), box=c.getBoundingClientRect()
      for(let dy=box.height*.3;dy<box.height*.75;dy+=9)
        for(let dx=box.width*.25;dx<box.width*.75;dx+=8){
          const x=box.x+dx,y=box.y+dy
          c.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y}))
          if(c.style.cursor==='pointer')return [x,y]
        }
      throw Error('no selectable individual')
    }""")
    page.mouse.click(x,y)
    expect(page.locator("#readout")).to_be_visible()


def download(button):
    with page.expect_download() as result:
        page.locator(button).click()
    return result.value.path().read_text()


def load(tab):
    tab.on("pageerror",lambda err:errors.append(str(err)))
    tab.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    tab.set_default_timeout(15000)
    if os.environ.get("STANDALONE"):
        tab.route(URL,lambda route:route.fulfill(content_type="text/html; charset=utf-8",path="dist/GENESIS.html"))
        tab.route("**/src/*",lambda route:route.abort())
    tab.goto(URL)
    tab.wait_for_function("t=>Number(document.querySelector('#time').textContent)>t",arg=2410 if CLASSIC else 3210)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium") or None)
    page = browser.new_page(viewport={"width":1366,"height":768})
    load(page)
    shot("field")
    page.click("#toggle")
    expect(page.locator("#status")).to_have_text("已暂停")
    page.wait_for_timeout(220)
    at = tick()
    page.click("#step")
    expect(page.locator("#time")).to_have_text(str(at+1).zfill(6))
    print("PASS clock")
    check_layout()
    if not CLASSIC:
        open_page("archive")
        untouched = download("#json")
        close()
        page.click("#mapBtn")
        check_page()
        groups = page.locator("[data-group]")
        count = groups.count()
        page.focus("#cutoff")
        page.keyboard.press("Home")
        assert groups.count()>count>1
        page.click("#resolutionReset")
        assert groups.count()==count
        groups.first.click()
        expect(page.locator("[data-group].on")).to_have_count(1)
        page.locator("[data-focus]").first.click()
        expect(page.locator("#fit")).to_have_text("165%")
        open_page("brain")
        assert page.locator(".matrix tbody tr").count()==16
        prev = page.inner_text("#responses")
        page.focus("#probe")
        page.keyboard.press("Home")
        assert "-1.50" in page.inner_text("#cueVal")
        assert page.inner_text("#responses")!=prev
        page.click("#noMemory")
        page.click("#restoreCue")
        assert page.inner_text("#responses")==prev
        page.click('[data-probe="11"]')
        assert page.input_value("#cue")=="11"
        close()
        open_page("garden")
        page.select_option("#reference","silent")
        page.fill("#gardenSeed","123")
        page.click("#plant")
        page.wait_for_selector("#gardencsv",timeout=45000)
        assert page.locator("#endpoints tbody tr").count()==4
        garden=download("#gardencsv").splitlines()
        assert len(garden)==165
        assert garden[1].split(",")[4:]==["silent","123","0","0","45","45"]
        assert garden[-1].split(",")[5:8]==["124","1","2000"]
        shot("garden")
        page.click("#again")
        page.click("#plant")
        close()
        print("PASS transplant, matched slots, CSV and worker cancellation")
        page.click("#return")
        page.click("#fit")
        page.click("#layers")
        page.click("[data-layer=exchange]")
        open_page("archive")
        assert untouched==download("#json")
        close()
        print("PASS group threshold, tracking, neural probe, exchange and unchanged world")
    page.click("#plus")
    expect(page.locator("#fit")).to_have_text("125%")
    page.click("#fit")
    click_cell()
    open_page("family")
    assert page.locator(".lineage tbody tr").count() > 0
    close()
    page.click("#follow")
    expect(page.locator("#fit")).to_have_text("225%")
    shot("follow")
    page.click("#return")
    page.click("#fit")
    page.click(".species")
    expect(page.locator("#unfilter")).to_be_visible()
    page.click("#unfilter")
    page.click("#layers")
    page.click("[data-layer=trails]")
    page.click('[data-speed="5"]')
    page.click("#toggle")
    page.wait_for_timeout(750)
    page.click("#toggle")
    assert tick()>at+5
    page.click("#full")
    shot("trails")
    page.click("#full")
    check_page()
    print("PASS camera, inspection, lineage, layer and speed")
    page.click("[data-tool=seed]")
    if CLASSIC:
        page.click('[data-add="1"]')
    n = int(page.inner_text("#pop"))
    page.locator("#sea").click(position={"x":320,"y":300})
    expect(page.locator("#pop")).to_have_text(str(n+1))
    for tool in ("feed","clear","select"):
        page.click('[data-tool="'+tool+'"]')
        if tool!="select":
            page.locator("#sea").click(position={"x":320,"y":300})
    page.focus("#q-light")
    page.keyboard.press("Home")
    open_page("params")
    assert page.input_value("#p-light")=="0"
    page.focus("#p-attack")
    page.keyboard.press("End")
    page.click("#apply")
    open_page("log")
    page.select_option("#logType","edit")
    assert "局部冲击" in page.inner_text("#events")
    assert "180%" in page.inner_text("#events")
    close()
    print("PASS edits and logs")
    open_page("analysis")
    shot("analysis")
    page.get_by_text("平均性状" if CLASSIC else "接触行为",exact=True).click()
    page.hover("#graph")
    data = download("#csv").splitlines()
    assert int(data[-1].split(",")[1])==n+1
    if not CLASSIC:
        open_page("library")
        assert page.locator("#specimen option").count()==16
        page.select_option("#specimen",label="种子 205 · #556")
        shot("specimen")
        open_page("sampleBrain")
        assert "24 / 64" in page.inner_text("#content")
        page.click(".backSample")
        open_page("sampleGarden")
        assert page.input_value("#gardenSeed")=="10410"
        page.select_option("#reference","deaf")
        page.fill("#gardenSeed","30001")
        page.click("#plant")
        page.wait_for_selector("#gardencsv",timeout=45000)
        shot("sampleResult")
        rows=download("#gardencsv").splitlines()
        assert rows[1].split(",")[:6]==["205","8000","556","80","deaf","30001"]
        pairs=[r.split(",")[-2:] for r in rows[41::41]]
        print("PASS archived transplant",pairs)
        page.click(".backSample")
        page.click("#introduce")
        page.locator("#sea").click(position={"x":430,"y":360})
        expect(page.locator("#readout")).to_be_visible()
        open_page("brain")
        assert "24 / 64" in page.inner_text("#content")
        close()
        page.click("#return")
        expect(page.locator("#pop")).to_have_text(str(n+2))
        open_page("log")
        assert "引入样本 205 / #556" in page.inner_text("#events")
    close()
    open_page("archive")
    page.click("#save")
    before = download("#json")
    close()
    open_page("compare")
    page.select_option("#factor","supply")
    page.click("#run")
    page.wait_for_selector("#paircsv",timeout=30000)
    shot("compare")
    page.click("#diet summary")
    diet = download("#dietcsv").splitlines()
    assert len(diet)==3
    if CLASSIC:
        assert int(diet[1].split(",")[4])>0
    else:
        for row in diet[1:]:
            # Turned light off earlier. Only particles and contact can contribute.
            solar,green,amber,draw = map(float,row.split(",")[4:])
            assert solar==0 and green+amber>0 and draw>=0
    assert page.locator("#diet tbody tr").count()==(5 if CLASSIC else 4)
    rows = download("#paircsv").splitlines()
    assert len(rows)==123
    assert rows[1].split(",")[2:]==rows[62].split(",")[2:]
    close()
    open_page("archive")
    assert before==download("#json")
    close()
    print("PASS history, isolated worker and CSV")
    open_page("new")
    page.locator(".presets button").nth(1).click()
    page.fill("#newSeed","712")
    page.click("form .primary")
    expect(page.locator("#name")).to_have_text("暮光深渊")
    open_page("new")
    page.click('[data-preset="4"]')
    page.check("#startPaused")
    page.click("form .primary")
    expect(page.locator("#status")).to_have_text("已暂停")
    assert tick()==0 and page.inner_text("#diversity")=="1"
    page.focus("#q-mutation")
    page.keyboard.press("Home")
    open_page("archive")
    initial=json.loads(download("#json"))["world"]
    assert initial["t"]==0 and initial["p"]["mutation"]==0 and len(initial["agents"])==90
    assert not any(any(a["brain"]) for a in initial["agents"])
    page.click("#load")
    expect(page.locator("#status")).to_have_text("已暂停")
    open_page("archive")
    assert before==download("#json")
    close()
    open_page("reset")
    page.click("#restart")
    expect(page.locator("#status")).to_have_text("运行中")
    assert tick()<2400
    open_page("archive")
    page.set_input_files("#file",{"name":"world.json","mimeType":"application/json","buffer":before.encode()})
    expect(page.locator("#status")).to_have_text("已暂停")
    assert int(json.loads(before)["world"]["t"])==tick()
    print("PASS new, reset, local and file restore")
    page.set_viewport_size({"width":390,"height":844})
    page.click("#mobileStats")
    expect(page.locator("aside")).to_be_visible()
    shot("dashboard")
    if not CLASSIC:
        open_page("map")
        close()
    page.click(".closePanel")
    click_cell()
    if not CLASSIC:
        open_page("brain")
        close()
        open_page("garden")
        close()
    page.click("#follow")
    expect(page.locator("aside")).to_be_hidden()
    page.click("#mobileStats")
    page.click("#dismiss")
    page.click("#fit")
    for name in ["analysis","new","log","help","archive"]:
        open_page(name)
        if name=="analysis":
            shot("smallanalysis")
            if not CLASSIC:
                open_page("library")
                shot("smalllibrary")
                open_page("sampleBrain")
                page.click(".backSample")
                open_page("sampleGarden")
        close()
    check_page()
    print("PASS mobile panel, inspection and dialogs")
    page.close()
    phone=browser.new_page(viewport={"width":375,"height":740},has_touch=True,is_mobile=True)
    load(phone)
    phone.tap("#toggle")
    phone.tap("#mobileStats")
    expect(phone.locator("#dashboard")).to_be_visible()
    phone.tap(".closePanel")
    phone.tap("#plus")
    expect(phone.locator("#fit")).to_have_text("125%")
    phone.tap("#layers")
    phone.tap("[data-layer=energy]")
    assert not errors, errors
    print("PASS touch emulation")
    browser.close()
