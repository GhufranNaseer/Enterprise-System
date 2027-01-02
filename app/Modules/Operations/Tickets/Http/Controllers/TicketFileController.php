<?php

namespace App\Modules\Operations\Tickets\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Operations\Tickets\Models\TicketFile;
use Illuminate\Support\Facades\Storage;

class TicketFileController extends Controller
{
    public function download(int $id)
    {
        $file = TicketFile::findOrFail($id);
        if ($file->hashname && Storage::disk('public')->exists($file->hashname)) {
            return Storage::disk('public')->download($file->hashname, $file->filename);
        }
        abort(404, 'Attachment file not found on disk.');
    }
}
