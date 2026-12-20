"""Edit genuine Firefox frame captures into a silent, subtitled 1080p MP4."""
from pathlib import Path
import argparse, json, math, subprocess, textwrap
import cairo
import gi
gi.require_version("Gst","1.0")
gi.require_version("GstPbutils","1.0")
from gi.repository import Gst, GstPbutils
from timeline import SHOTS, CHAPTERS, SHORT_SHOTS, SHORT_CHAPTERS
Gst.init(None)
HERE=Path(__file__).resolve().parent
CAP=HERE/'assets/local'
W,H,FPS=1920,1080,24
END=SHOTS[-1][0]
BG='08152B'
LIGHT='EAF2FF'
BLUE='75AEFF'
TEAL='6CEED2'
def rgb(hexcode):
    return tuple(int(hexcode[i:i+2],16)/255 for i in (0,2,4))
def color(c,h,a=1):
    c.set_source_rgba(*rgb(h),a)
def box(c,x,y,w,h,r,ink,edge=0,a=1):
    c.new_path()
    for i,(cx,cy) in enumerate([(x+w-r,y+r),(x+w-r,y+h-r),(x+r,y+h-r),(x+r,y+r)]):
        c.arc(cx,cy,r,(i-1)*math.pi/2,i*math.pi/2)
    c.close_path()
    if not ink:
        c.clip()
        return
    color(c,ink,a)
    if edge:
        c.set_line_width(edge)
        c.stroke()
    else:c.fill()
def text(c,s,x,y,size,ink='FFFFFF',bold=False,align='left',font='Ubuntu',maxw=1850):
    c.select_font_face(font,0,int(bold))
    c.set_font_size(size)
    ext=c.text_extents(s)
    assert ext.width<=maxw, (s,ext.width)
    color(c,ink)
    c.move_to(x-ext.x_advance*{'left':0,'center':.5,'right':1}[align],y)
    c.show_text(s)
def mark(c,x,y,scale):
    c.save()
    c.translate(x,y)
    c.scale(scale,scale)
    box(c,0,0,60,60,15,'1664FB')
    color(c,'FFFFFF')
    c.set_line_width(4)
    for dy in (17,43):
        c.move_to(16,30)
        c.curve_to(33,30,25,dy,44,dy)
        c.stroke()
    for u,v in [(16,30),(44,17),(44,43)]:
        c.arc(u,v,6,0,math.tau)
        color(c,'1664FB')
        c.fill_preserve()
        color(c,'FFFFFF')
        c.stroke()
    c.restore()
def section(t, chapters):
    return max(i for i,(start,_) in enumerate(chapters) if start<=t)
def srt_time(t):
    return f'00:{t//60:02}:{t%60:02},000'
def captions(shots):
    previous = 0
    cues = []
    for i, (end, _, _, _, caption) in enumerate(shots, 1):
        if end <= previous or not caption.strip():
            raise ValueError(f"Invalid cue {i}")
        cues.append(f"{i}\n{srt_time(previous)} --> {srt_time(end)}\n{caption}\n")
        previous = end
    return "\n".join(cues)


def surface():
    return cairo.ImageSurface(cairo.FORMAT_RGB24,W,H)
def ease(t):
    n=min(1,max(0,t))
    return n*n*(3-2*n)
def source(name):
    if name=='hosted':return 'JIRA   /   HOSTED EXAMPLE   ·   STILL'
    if name.startswith('context'):return 'LOCAL   /   SYNTHETIC CONTEXT'
    if name=='evidence-bench':return 'LOCAL   /   MEASURED BENCHMARK'
    if name=='cli':return 'LOCAL   /   EVIDENCE REPLAY'
    if name=='architecture':return 'ENGINE   /   ARCHITECTURE'
    if name in ('start','end'):return 'WORKFLOW VERIFICATION'
    return 'LOCAL   /   EXAMPLE PROCESS'
def feature(c,name,output):
    if name in ('start','end'):
        for x in range(78,1900,40):
            for y in range(136,920,40):
                color(c,'254069',.65)
                c.arc(x,y,1.5,0,math.tau)
                c.fill()
        if name=='start':
            text(c,'PROCUREMENT    /    A FAILURE IN THREE ACTIONS',960,267,27,TEAL,True,'center')
            text(c,'One approval. Two revisions.',960,423,101,LIGHT,True,'center')
            for col,(head,num,detail,accent) in enumerate([
                ('01   /   FINANCE','$8,000','Approved revision 1',TEAL),
                ('02   /   REQUESTER','$24,000','Edited to revision 2',BLUE),
                ('03   /   AUTOMATION','$24,000','Issued on approval 1','FF999D')]):
                x=137+col*572
                box(c,x,523,504,236,24,'102542')
                text(c,head,x+35,579,24,accent,True)
                text(c,num,x+35,664,62,LIGHT,True)
                text(c,detail,x+35,720,28,LIGHT)
                if col<2:text(c,'→',x+537,657,47,BLUE,True,'center','DejaVu Sans')
        else:
            mark(c,888,255,2.4)
            text(c,'Counterpath',960,565,130,LIGHT,True,'center')
            text(c,'Find the failure before your team lives through it.',960,663,46,TEAL,False,'center')
    elif name=='cli':
        text(c,'Independent replay',156,259,76,LIGHT,True)
        box(c,157,338,1606,366,24,'122B48')
        text(c,'TERMINAL     /     EXPORTED PROCUREMENT RUN',212,412,26,BLUE,True)
        text(c,'$ npm run verify:evidence -- demo/assets/local/counterpath.json',211,511,39,LIGHT,False,'left','Ubuntu Mono',1500)
        text(c,output,211,615,53,TEAL,True,'left','Ubuntu Mono')
        text(c,'The replay checks legal actions and the final policy violation.',158,802,37,LIGHT)
    else:
        text(c,'What happens when you run a check?',960,308,68,LIGHT,True,'center')
        for i,(a,b) in enumerate([('Context','Confirm rules'),('Model','Bound states'),('Explore','Check orders'),('Replay','Verify a failure'),('Repair','Test progress')]):
            x=68+i*365
            box(c,x,426,318,248,22,'122B48')
            text(c,'0'+str(i+1),x+28,492,29,TEAL,True)
            text(c,a,x+28,564,44,LIGHT,True)
            text(c,b,x+28,622,28,'BED3EF')
            if i!=4:text(c,'→',x+341,562,34,BLUE,True,'center','DejaVu Sans')
        text(c,'Results apply to the stated model, assumptions and search bounds.',960,796,36,LIGHT,False,'center')
def base_image(name,rect,output,hosted):
    shot=surface()
    c=cairo.Context(shot)
    color(c,BG)
    c.paint()
    if not rect:
        feature(c,name,output)
        return shot
    path=hosted if name=='hosted' else CAP/(name+'.png')
    frame=cairo.ImageSurface.create_from_png(str(path))
    x,y,w=rect
    if name=='hosted':
        assert (frame.get_width(),frame.get_height())==(1920,1080)
        assert x>=394 and y>=212 and x+w<=1910 and y+w*840/1816<1039
    else:
        assert frame.get_width()==1440 and x+w<=1440 and y+w*840/1816<=frame.get_height()
    box(c,52,92,1816,840,17,None)
    k=1816/w
    c.translate(52-k*x,92-k*y)
    c.scale(k,k)
    c.set_source_surface(frame,0,0)
    c.get_source().set_filter(cairo.FILTER_BILINEAR)
    c.paint()
    return shot
def frame(t,start,shot,old,current,chapters,duration):
    end,name,view,focus,caption=shot
    local=t-start
    n=section(start,chapters)
    result=surface()
    c=cairo.Context(result)
    mix=ease(local/.24)
    if mix<1:
        if old:
            c.set_source_surface(old,0,0)
        else:color(c,BG)
        c.paint()
    c.save()
    # Push in gently to selected controls while keeping the caption rail stationary.
    if focus and name in ("context-links","overview","context-review","context-below","studio","repair-good","repair-block","race-fix","race-alternate","hire-guard","library-saved","evidence-json","evidence-bench"):
        x=52+(focus[0]+focus[2]*.5-view[0])*1816/view[2]
        y=92+(focus[1]+focus[3]*.5-view[1])*1816/view[2]
        zoom=1+.095*ease((local-.3)/(end-start-1.1))
        box(c,52,92,1816,840,17,None)
        c.translate(x,y)
        c.scale(zoom,zoom)
        c.translate(-x,-y)
    c.set_source_surface(current,0,0)
    c.paint_with_alpha(mix)
    if focus:
        k=1816/view[2]
        x=52+(focus[0]-view[0])*k
        y=92+(focus[1]-view[1])*k
        width,height=focus[2]*k,focus[3]*k
        opacity=.92*ease((local-.6)/.4)*ease((end-t-.18)/.28)
        d=10*(1-ease((local-.6)/.55))
        box(c,x-d,y-d,width+2*d,height+2*d,14,'1461ED',4,opacity)
    c.restore()
    mark(c,57,23,.78)
    text(c,'Counterpath',120,58,34,LIGHT,True)
    text(c,f'{n+1:02}   /   {chapters[n][1]}',398,58,30,'BDD5F6')
    text(c,source(name),1857,57,24,TEAL if name=='hosted' else BLUE,True,'right')
    lines=textwrap.wrap(caption,width=82,break_long_words=False)
    if len(lines)>1:
        lines=textwrap.wrap(caption,width=max(len(caption)//2+8,51))
    assert len(lines)<=2
    for i,line in enumerate(lines):
        text(c,line,960,1011+(i-(len(lines)-1)/2)*46,39,LIGHT,False,'center',maxw=1810)
    color(c,'244365')
    c.rectangle(0,1072,W,8)
    c.fill()
    color(c,'4189FF')
    c.rectangle(0,1072,W*t/duration,8)
    c.fill()
    if t>duration-.35:
        color(c,BG,ease((t-duration+.35)/.35))
        c.paint()
    return result
def encode(out):
    pipeline=Gst.parse_launch(
        f'appsrc name=frames is-live=false block=true format=time caps=video/x-raw,format=BGRx,width={W},height={H},framerate={FPS}/1 '
        '! videoconvert ! video/x-raw,format=I420,colorimetry=bt709,chroma-site=mpeg2 '
        '! vp9enc deadline=1 cpu-used=5 threads=8 row-mt=true tile-columns=2 lag-in-frames=0 end-usage=cq cq-level=13 target-bitrate=7000000 keyframe-max-dist=96 '
        '! capssetter caps="video/x-vp9,chroma-format=(string)4:2:0,chroma-site=(string)mpeg2,colorimetry=(string)bt709,bit-depth-luma=(uint)8,bit-depth-chroma=(uint)8" '
        '! mp4mux faststart=true ! filesink name=file')
    pipeline.get_by_name('file').set_property('location',str(out))
    pipeline.set_state(Gst.State.PLAYING)
    src=pipeline.get_by_name('frames')
    def send(image,i):
        data = image.get_data()
        buf = Gst.Buffer.new_allocate(None, len(data), None)
        buf.fill(0, bytes(data))
        buf.pts=i*Gst.SECOND//FPS
        buf.duration=(i+1)*Gst.SECOND//FPS-buf.pts
        if src.emit('push-buffer',buf)!=Gst.FlowReturn.OK:raise RuntimeError('encoder stopped')
    def finish():
        src.emit('end-of-stream')
        msg=pipeline.get_bus().timed_pop_filtered(120*Gst.SECOND,Gst.MessageType.ERROR|Gst.MessageType.EOS)
        pipeline.set_state(Gst.State.NULL)
        if not msg or msg.type!=Gst.MessageType.EOS:
            raise RuntimeError(msg.parse_error() if msg else 'encode timeout')
    return send,finish
def verify(path, duration=END, limit=300):
    info=GstPbutils.Discoverer.new(10*Gst.SECOND).discover_uri(path.resolve().as_uri())
    assert info.get_result()==GstPbutils.DiscovererResult.OK
    streams=info.get_video_streams()
    assert len(streams)==1 and not info.get_audio_streams()
    v=streams[0]
    assert (v.get_width(),v.get_height())==(W,H)
    assert v.get_framerate_num() == FPS * v.get_framerate_denom() > 0
    assert info.get_duration()==duration*Gst.SECOND and duration<limit
    print(f'Verified {W}×{H}, {duration} seconds, one video stream and zero audio streams')
def render(args):
    shots, chapters = (SHORT_SHOTS, SHORT_CHAPTERS) if args.short else (SHOTS, CHAPTERS)
    duration = shots[-1][0]
    limit = 180 if args.short else 300
    if duration >= limit:
        raise ValueError(f"Edit must be under {limit} seconds")
    if args.out is None:
        args.out = HERE / ("Counterpath-Short.mp4" if args.short else "Counterpath.mp4")
    srt = HERE / ("submission.srt" if args.short else "walkthrough.srt")
    srt.write_text(captions(shots), encoding="utf-8")
    replay=subprocess.check_output(['npm','run','verify:evidence','--','demo/assets/local/counterpath.json'],cwd=HERE.parent,text=True)
    output=replay.strip().splitlines()[-1]
    assert output=='Reproduced VIOLATION_FOUND'
    (CAP/'verify.log').write_text(replay)
    if not args.proof:
        if args.out.exists(): raise FileExistsError(args.out)
        send,finish=encode(args.out)
    old=None
    start=0
    for i,shot in enumerate(shots):
        end,name,rect,focus,caption=shot
        current=base_image(name,rect,output,args.hosted)
        if args.proof:
            proof=frame(start+2,start,shot,old,current,chapters,duration)
            prefix = 'short' if args.short else 'proof'
            proof.write_to_png(str(CAP/f'{prefix}-{i:02}.png'))
        else:
            print(f'{start:03}  {name}',flush=True)
            for j in range(start*FPS,end*FPS):
                send(frame(j/FPS,start,shot,old,current,chapters,duration),j)
        old=current
        start=end
    if not args.proof:
        finish()
        verify(args.out, duration, limit)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--hosted',type=Path,required=True,help='Private 1920x1080 hosted screenshot in the documented layout')
    parser.add_argument('--short', action='store_true', help='Render the sub-three-minute submission edit')
    parser.add_argument('--out',type=Path)
    parser.add_argument('--proof',action='store_true',help='Render one proof frame per shot for manual inspection')
    render(parser.parse_args())
