<?php

namespace App\Modules\Operations\GatePass\Models;

use Illuminate\Database\Eloquent\Model;

class GatePassAttachment extends Model
{
    protected $fillable = ['gate_pass_request_id', 'file_name', 'hash_name', 'size', 'external_link'];
}
