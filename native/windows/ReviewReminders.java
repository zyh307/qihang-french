package cn.qihang.oral;

import java.io.File;
import java.util.concurrent.TimeUnit;

/** Remove the old per-user task on a manual launch, never during a package check. */
final class ReviewReminders {
 private ReviewReminders() {}

 static void retireLegacyTask(File data) {
  File script=new File(data,"review-reminder.ps1");
  if(!script.isFile())return;
  Thread cleanup=new Thread(()->{
   // Match both the root task name and the old action for this data directory.
   // The old script is never executed. Pass the path as data, not as shell code.
   String command="""
    $ErrorActionPreference='Stop'
    $task=Get-ScheduledTask -TaskPath '\\' -TaskName 'QihangFrenchReview' -ErrorAction SilentlyContinue
    if (!$task -or $task.Actions.Count -ne 1) {exit 1}
    $action=$task.Actions[0]
    if ([IO.Path]::GetFileName($action.Execute) -ne 'powershell.exe') {exit 1}
    $expected='-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File '+[char]34+$env:QIHANG_OLD_REMINDER+[char]34
    if ($action.Arguments -ne $expected) {exit 1}
    Unregister-ScheduledTask -InputObject $task -Confirm:$false
    """;
   try{
    File powershell=new File(System.getenv("SystemRoot"),"System32/WindowsPowerShell/v1.0/powershell.exe");
    ProcessBuilder builder=new ProcessBuilder(powershell.getPath(),"-NoProfile","-NonInteractive","-WindowStyle","Hidden","-Command",command);
    builder.environment().put("QIHANG_OLD_REMINDER",script.getCanonicalPath());
    Process child=builder.redirectOutput(ProcessBuilder.Redirect.DISCARD).redirectError(ProcessBuilder.Redirect.DISCARD).start();
    if(!child.waitFor(12,TimeUnit.SECONDS))child.destroyForcibly();
    else if(child.exitValue()==0)script.delete();
   }catch(InterruptedException e){Thread.currentThread().interrupt();}
   catch(java.io.IOException ignored){/* Leave the legacy file for the next launch. */}
  },"retire-review-task");
  cleanup.setDaemon(true);
  cleanup.start();
 }
}
